/** Heuristic musical-tradition likelihoods from signal features. */
import { clamp } from '../theory/pitch';

export interface TraditionFeatures {
  /** Share of voiced melody frames between semitones (0–1). */
  glideIndex: number;
  /** Chord changes per minute. */
  chordChangeRate: number;
  /** Mean best-chord cosine similarity (0–1). */
  triadicity: number;
  /** Share of bass frames on the tonic pitch class (0–1). */
  droneIndex: number;
  /** Fraction of frames with a tracked melody pitch. */
  voicedFraction: number;
}

export interface TraditionScores {
  western: number;
  indian: number;
}

/** `ragaPhrases` (0 to 1) is how strongly the melody speaks in the phrases of a known raga. */
export function traditionScores(f: TraditionFeatures, pentatonicFit: number, ragaPhrases = 0): TraditionScores {
  const glide = clamp((f.glideIndex - 0.15) / 0.3, 0, 1);
  const change = clamp(f.chordChangeRate / 50, 0, 1);
  const triad = clamp((f.triadicity - 0.55) / 0.3, 0, 1);
  const drone = clamp((f.droneIndex - 0.3) / 0.5, 0, 1);
  // A static bass (drone) means "chords" are mostly melody-over-drone, so discount harmonic cues.
  const harmonic = (0.5 * triad + 0.5 * change) * (1 - 0.7 * drone);
  const raw = {
    western: 0.85 * harmonic + 0.15 * (1 - glide) - 0.25 * drone,
    indian: 0.5 * drone + 0.3 * glide + 0.2 * (1 - change) + 0.15 * clamp(pentatonicFit, 0, 1) + 0.3 * clamp(ragaPhrases, 0, 1),
  };
  const vals = Object.values(raw).map((v) => Math.exp(3 * v));
  const sum = vals.reduce((a, b) => a + b, 0);
  return { western: vals[0] / sum, indian: vals[1] / sum };
}
