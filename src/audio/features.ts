/** Heuristic musical-tradition likelihoods from signal features. */
import { clamp } from '../theory/pitch';

export interface TraditionFeatures {
  /** Share of chroma energy on quarter-tone bins (0–1). */
  quarterToneIndex: number;
  /** Share of voiced melody frames between semitones (0–1). */
  glideIndex: number;
  /** Chord changes per minute. */
  chordChangeRate: number;
  /** Mean best-chord cosine similarity (0–1). */
  triadicity: number;
  /** Share of bass frames on the tonic pitch class (0–1). */
  droneIndex: number;
  /** Share of melody time whose notes sit closer to a quarter tone than to a semitone (0–1). */
  melodyQuarterToneFraction: number;
  /** Fraction of frames with a tracked melody pitch. */
  voicedFraction: number;
}

export interface TraditionScores {
  western: number;
  indian: number;
  arabic: number;
  eastAsian: number;
}

export function traditionScores(f: TraditionFeatures, pentatonicFit: number): TraditionScores {
  const qt = Math.max(clamp((f.quarterToneIndex - 0.12) / 0.2, 0, 1), clamp((f.melodyQuarterToneFraction - 0.06) / 0.2, 0, 1));
  const glide = clamp((f.glideIndex - 0.15) / 0.3, 0, 1);
  const change = clamp(f.chordChangeRate / 50, 0, 1);
  const triad = clamp((f.triadicity - 0.55) / 0.3, 0, 1);
  const drone = clamp((f.droneIndex - 0.3) / 0.5, 0, 1);
  // A static bass (drone) means "chords" are mostly melody-over-drone, so discount harmonic cues.
  const harmonic = (0.5 * triad + 0.5 * change) * (1 - 0.7 * drone);
  const raw = {
    western: 0.85 * harmonic + 0.15 * (1 - glide) - 0.6 * qt - 0.25 * drone,
    indian: 0.5 * drone + 0.3 * glide + 0.2 * (1 - change) + 0.15 * clamp(pentatonicFit, 0, 1) - 0.5 * qt,
    arabic: 0.8 * qt + 0.1 * glide + 0.1 * drone,
    eastAsian: 0.6 * clamp(pentatonicFit, 0, 1) + 0.2 * (1 - change) + 0.2 * (1 - glide) - 0.5 * qt - 0.45 * drone,
  };
  const vals = Object.values(raw).map((v) => Math.exp(3 * v));
  const sum = vals.reduce((a, b) => a + b, 0);
  return { western: vals[0] / sum, indian: vals[1] / sum, arabic: vals[2] / sum, eastAsian: vals[3] / sum };
}
