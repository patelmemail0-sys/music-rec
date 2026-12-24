/** Is this Indian classical music, one melody over a drone, or Western music, a tune inside harmony? */
import { clamp } from '../theory/pitch';
import type { Texture } from './drone';

export interface TraditionFeatures extends Texture {
  /** Chord changes per minute. A melody over a drone also reads as changing chords, so this says nothing about tradition. */
  chordChangeRate: number;
}

export interface TraditionScores {
  western: number;
  indian: number;
}

/**
 * Below this share of accompaniment, recordings are more often concerts than songs. In a short stretch less of a tanpura is
 * recognised as a drone, so a 90-second preview gets more leeway than a whole piece. Between the two it is interpolated.
 */
const fewParts = (seconds: number) => 0.55 - 0.05 * clamp((seconds - 90) / 90, 0, 1);

/**
 * The numbers come from half of the recordings in scripts/ragas/evaluate-audio.ts, whole and in excerpts; it measures the guess on the rest.
 * `seconds` is the length of the recording, `ragaPhrases` (0 to 1) is how strongly the melody speaks in the phrases of a known raga.
 */
export function traditionScores(f: TraditionFeatures, seconds: number, ragaPhrases = 0): TraditionScores {
  const oneLine = clamp(20 * (fewParts(seconds) - f.accompaniment), -4, 4);
  // Someone humming any tune alone is one line too, so without a drone it takes raga phrases to call it Indian. Where there
  // is nothing but the tune, a faint steady tone may be the hum of the room, so the drone has to be louder.
  const bare = clamp((0.2 - f.accompaniment) / 0.1, 0, 1);
  const noDrone = 4.5 * (1 - clamp((f.drone - 0.1 * bare) / (0.02 + 0.08 * bare), 0, 1));
  // Plain chords mean harmony even under a long pedal note, as in a simple keyboard version of a song.
  const chords = 4 * clamp((f.triads - 0.75) / 0.1, 0, 1) * clamp((f.accompaniment - 0.1) / 0.2, 0, 1);
  const indian = 1 / (1 + Math.exp(noDrone + chords - oneLine - 1.5 * clamp(ragaPhrases, 0, 1)));
  return { western: 1 - indian, indian };
}
