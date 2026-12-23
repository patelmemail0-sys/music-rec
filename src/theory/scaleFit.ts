/**
 * Fit a quarter-tone chroma histogram against every scale × tonic and group the
 * winners so the same pitch set can be named in each tradition.
 */
import { ALL_SCALES, type ScaleDef, type Tradition, pitchSetKey } from './scales';
import { mod } from './pitch';

export interface ScaleMatch {
  scale: ScaleDef;
  tonicPc: number;
  /** Higher is better; roughly in-scale energy minus out-of-scale energy. */
  score: number;
  /** Fraction of chroma energy that lies on scale degrees (0–1). */
  coverage: number;
}

export interface ScaleFitOptions {
  /** Optional prior over the 12 tonic pitch classes (e.g. from key detection). */
  tonicPrior?: number[];
  candidates?: ScaleDef[];
  /** Penalty weight for out-of-scale energy. */
  lambda?: number;
}

/** Normalize a vector to sum 1 (returns zeros if empty). */
export function normalizeSum(v: ArrayLike<number>): number[] {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i];
  const out = new Array<number>(v.length);
  for (let i = 0; i < v.length; i++) out[i] = s > 0 ? v[i] / s : 0;
  return out;
}

/** Collapse a 24-bin chroma to 12 (odd bins split to neighbours). */
export function chroma24to12(c24: ArrayLike<number>): number[] {
  const out = new Array<number>(12).fill(0);
  for (let b = 0; b < 24; b++) {
    if (b % 2 === 0) out[b / 2] += c24[b];
    else { out[mod((b - 1) / 2, 12)] += c24[b] / 2; out[mod((b + 1) / 2, 12)] += c24[b] / 2; }
  }
  return out;
}

/** Membership mask over the 24 quarter-tone bins for a scale at a tonic. */
export function scaleMask24(scale: ScaleDef, tonicPc: number): Uint8Array {
  const mask = new Uint8Array(24);
  for (const d of scale.degrees) {
    const bin = mod(Math.round((tonicPc * 100 + d) / 50), 24);
    mask[bin] = 1;
  }
  return mask;
}

export function fitScales(chroma24: ArrayLike<number>, opts: ScaleFitOptions = {}): ScaleMatch[] {
  const c = normalizeSum(chroma24);
  const c12 = chroma24to12(c);
  const lambda = opts.lambda ?? 1.0;
  const candidates = opts.candidates ?? ALL_SCALES;
  const prior = opts.tonicPrior ? normalizeSum(opts.tonicPrior) : undefined;
  const out: ScaleMatch[] = [];

  for (const scale of candidates) {
    for (let t = 0; t < 12; t++) {
      const mask = scaleMask24(scale, t);
      let inE = 0, outE = 0, missing = 0;
      for (let b = 0; b < 24; b++) {
        if (mask[b]) { inE += c[b]; if (c[b] < 0.015) missing++; }
        else outE += c[b];
      }
      // Scale degrees that never sound count against a candidate (favours the smaller true set).
      let score = inE - lambda * outE - 0.04 * missing;
      // Tonic and fifth emphasis: tonal music dwells on them.
      score += 0.25 * c12[t] + 0.10 * c12[mod(t + 7, 12)];
      if (prior) score += 0.6 * prior[t];
      // Parsimony: among equal coverage prefer fewer degrees.
      score -= 0.004 * scale.degrees.length;
      out.push({ scale, tonicPc: t, score, coverage: inE });
    }
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

/** Best match per tradition (top-N each), preserving global order. */
export function bestPerTradition(matches: ScaleMatch[], n = 3): Record<Tradition, ScaleMatch[]> {
  const res: Record<Tradition, ScaleMatch[]> = { western: [], hindustani: [], carnatic: [] };
  for (const m of matches) {
    const arr = res[m.scale.tradition];
    if (arr.length < n) arr.push(m);
  }
  return res;
}

/** Coverage of the best-scoring five-note scale in `matches` (score order), 0 when none is listed. */
export function pentatonicCoverage(matches: ScaleMatch[]): number {
  return matches.find((m) => m.scale.degrees.length === 5)?.coverage ?? 0;
}

/** Scales (any tradition) with exactly the same pitch set and tonic as `m`. */
export function equivalentsOf(m: ScaleMatch, matches: ScaleMatch[]): ScaleMatch[] {
  const key = pitchSetKey(m.scale.degrees);
  return matches.filter((x) => x.tonicPc === m.tonicPc && x.scale.id !== m.scale.id && pitchSetKey(x.scale.degrees) === key);
}

/** Pitch classes (0–11) present in a 12-TET scale at a tonic. */
export function scalePitchClasses(scale: ScaleDef, tonicPc: number): number[] {
  return Array.from(new Set(scale.degrees.map((d) => mod(Math.round((tonicPc * 100 + d) / 100), 12)))).sort((a, b) => a - b);
}
