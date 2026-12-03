/** Key finding by Krumhansl–Kessler profile correlation. */
import { mod, pcName, keyPrefersFlats } from './pitch';

export type Mode = 'major' | 'minor';

export interface KeyEstimate {
  tonicPc: number;
  mode: Mode;
  /** Pearson correlation with the K-K profile, in [−1, 1]. */
  correlation: number;
  /** 0–1: how clearly the winner beats the runner-up. */
  confidence: number;
  name: string;
  preferFlats: boolean;
}

export const KK_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
export const KK_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

export function pearson(a: number[], b: number[]): number {
  const n = a.length;
  let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma, y = b[i] - mb;
    num += x * y; da += x * x; db += y * y;
  }
  const den = Math.sqrt(da * db);
  return den === 0 ? 0 : num / den;
}

export function rotate<T>(arr: T[], k: number): T[] {
  const n = arr.length;
  return arr.map((_, i) => arr[mod(i - k, n)]);
}

export function keyName(tonicPc: number, mode: Mode): string {
  return `${pcName(tonicPc, keyPrefersFlats(tonicPc, mode))} ${mode}`;
}

/** Rank all 24 keys for a 12-bin chroma vector. */
export function estimateKeys(chroma12: number[]): KeyEstimate[] {
  const results: KeyEstimate[] = [];
  for (let t = 0; t < 12; t++) {
    const maj = pearson(chroma12, rotate(KK_MAJOR, t));
    const min = pearson(chroma12, rotate(KK_MINOR, t));
    results.push({ tonicPc: t, mode: 'major', correlation: maj, confidence: 0, name: keyName(t, 'major'), preferFlats: keyPrefersFlats(t, 'major') });
    results.push({ tonicPc: t, mode: 'minor', correlation: min, confidence: 0, name: keyName(t, 'minor'), preferFlats: keyPrefersFlats(t, 'minor') });
  }
  results.sort((a, b) => b.correlation - a.correlation);
  const top = results[0].correlation;
  const second = results[1].correlation;
  const conf = Math.max(0, Math.min(1, (top - second) / Math.max(1e-6, Math.abs(top)) * 2 + Math.max(0, top) * 0.5));
  results[0].confidence = conf;
  for (let i = 1; i < results.length; i++) {
    results[i].confidence = Math.max(0, Math.min(1, Math.max(0, results[i].correlation) * 0.5));
  }
  return results;
}

/** Relative key (A minor ↔ C major). */
export function relativeKey(k: { tonicPc: number; mode: Mode }): { tonicPc: number; mode: Mode } {
  return k.mode === 'major'
    ? { tonicPc: mod(k.tonicPc + 9, 12), mode: 'minor' }
    : { tonicPc: mod(k.tonicPc + 3, 12), mode: 'major' };
}
