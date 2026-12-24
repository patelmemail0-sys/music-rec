/**
 * The trained half of raga recognition. Labelled recordings nudge each raga's written grammar toward what performers do,
 * and decide how much each clue counts. With one to five recordings per raga the written record stays in charge:
 * PRIOR says how many recordings it is worth.
 */
import { CLUES, RECORD_GRAMMARS, RECORD_MODEL, type Grammar, type MelodySummary, type RagaModel, type Weights } from './ragaFit';

/** What one or more recordings of a raga showed, summed so recordings can be added and removed. */
export interface Observed { tracks: number; hist: number[]; rests: number[]; /** Per starting note: summed step shares and their weight. */ steps: number[]; rows: number[] }

export interface Learned {
  source: string;
  licence: string;
  recordings: number;
  albums: number;
  prior: number;
  weights: Weights;
  ragas: Record<string, Observed>;
}

export const emptyObserved = (): Observed => ({ tracks: 0, hist: new Array(12).fill(0), rests: new Array(12).fill(0), steps: new Array(288).fill(0), rows: new Array(12).fill(0) });

export function observe(m: MelodySummary): Observed {
  const o = emptyObserved();
  o.tracks = 1; o.hist = [...m.hist]; o.rests = [...m.rests];
  for (let a = 0; a < 12; a++) {
    let count = 0;
    for (let k = 0; k < 24; k++) count += m.steps[a * 24 + k];
    if (!count) continue;
    // A note heard twice says little about where it leads; one heard two hundred times says a lot.
    const trust = count / (count + 10);
    o.rows[a] = trust;
    for (let k = 0; k < 24; k++) o.steps[a * 24 + k] = (m.steps[a * 24 + k] / count) * trust;
  }
  return o;
}

export function addObserved(into: Observed, o: Observed, sign = 1): Observed {
  into.tracks += sign * o.tracks;
  for (const k of ['hist', 'rests', 'steps', 'rows'] as const) for (let i = 0; i < into[k].length; i++) into[k][i] += sign * o[k][i];
  return into;
}

/** The written grammar, moved toward the recordings. */
export function adjust(g: Grammar, o: Observed | undefined, prior: number): Grammar {
  if (!o || o.tracks < 1) return g;
  const blend = (p: number[], seen: number[]) => {
    const v = p.map((x, i) => prior * x + Math.max(0, seen[i]) + 0.004), s = v.reduce((a, b) => a + b, 0);
    return v.map((x) => x / s);
  };
  const steps = new Float64Array(288);
  for (let a = 0; a < 12; a++) for (let k = 0; k < 24; k++) {
    const i = a * 24 + k;
    steps[i] = (prior * g.steps[i] + Math.max(0, o.steps[i])) / (prior + Math.max(0, o.rows[a]));
  }
  return { ...g, hist: blend(g.hist, o.hist), rests: blend(g.rests, o.rests), steps };
}

export function modelFrom(learned: Learned | null): RagaModel {
  if (!learned) return RECORD_MODEL;
  return { grammars: RECORD_GRAMMARS.map((g) => adjust(g, learned.ragas[g.raga.id], learned.prior)), weights: learned.weights };
}

/** One training example: the clue values of every raga for a recording, and which raga it is. */
export interface Example { clues: number[][]; answer: number }

/**
 * Fits the clue weights by maximum likelihood (softmax over ragas), pulled toward `start` so that a few dozen
 * recordings cannot push a clue to an extreme.
 */
export function fitWeights(examples: Example[], start: Weights, pull = 0.02): Weights {
  const w0 = CLUES.map((c) => start[c]), w = [...w0];
  const scale = CLUES.map((_, c) => {
    let s = 0, n = 0;
    for (const e of examples) { const mean = e.clues.reduce((a, r) => a + r[c], 0) / e.clues.length; for (const r of e.clues) { s += (r[c] - mean) ** 2; n++; } }
    return Math.sqrt(s / Math.max(1, n)) || 1;
  });
  for (let it = 0; it < 400; it++) {
    const grad = new Array<number>(CLUES.length).fill(0);
    for (const e of examples) {
      const z = e.clues.map((r) => r.reduce((a, v, c) => a + v * w[c], 0)), top = Math.max(...z);
      const p = z.map((v) => Math.exp(v - top)), sum = p.reduce((a, b) => a + b, 0);
      for (let c = 0; c < w.length; c++) {
        let expected = 0;
        for (let r = 0; r < p.length; r++) expected += (p[r] / sum) * e.clues[r][c];
        grad[c] += (e.clues[e.answer][c] - expected) / examples.length;
      }
    }
    // Steps are taken in units of each clue's spread; every clue is evidence for a raga, so no weight goes negative.
    for (let c = 0; c < w.length; c++) w[c] = Math.max(0, w[c] + 0.6 * (grad[c] / scale[c] ** 2 - pull * (w[c] - w0[c])));
  }
  return Object.fromEntries(CLUES.map((c, i) => [c, w[i]])) as Weights;
}
