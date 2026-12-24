/** Turns written phrases into the pitch curve a singer would leave, so tests need no audio. */
import type { PitchCurve } from '../../src/audio/types';
import { parsePhrase } from '../../src/theory/ragas/schema';

const HOP = 512 / 22050;

export function sing(phrases: string[], { sa = 60, beat = 0.35, vibrato = 0.15 } = {}): PitchCurve {
  const midi: number[] = [];
  const hold = (seconds: number, at: (t: number) => number) => {
    const n = Math.round(seconds / HOP);
    for (let i = 0; i < n; i++) midi.push(at(i / Math.max(1, n - 1)));
  };
  for (const text of phrases) {
    let prev: number | null = null;
    for (const n of parsePhrase(text)) {
      const target = sa + n.semi, from = prev ?? target;
      if (n.meend) hold(0.35, (t) => from + (target - from) * t);
      const start = midi.length;
      hold(beat * (1 + 1.6 * n.hold), () => target);
      for (let i = start; i < midi.length; i++) midi[i] += vibrato * Math.sin(2 * Math.PI * 5.5 * (i - start) * HOP);
      if (n.breath) hold(0.4, () => NaN);
      prev = n.breath ? null : target;
    }
    hold(0.5, () => NaN);
  }
  return { midi: Float32Array.from(midi), times: Float32Array.from(midi, (_, i) => i * HOP) };
}
