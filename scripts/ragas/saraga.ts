// Shared by train.ts and evaluate.ts: the labelled Saraga recordings as melody summaries, and album-held-out scoring.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PitchCurve } from '../../src/audio/types';
import { segmentSwaras } from '../../src/audio/swara';
import { RAGAS, ragaByName } from '../../src/theory/ragas';
import { ragaSwaras, swaraPc } from '../../src/theory/ragas/schema';
import { CLUES, DEFAULT_WEIGHTS, RECORD_GRAMMARS, balanceClues, clueValues, summarizeMelody, type Clue, type Grammar, type MelodySummary, type Weights } from '../../src/theory/ragaFit';
import { addObserved, adjust, emptyObserved, fitWeights, observe, type Example, type Observed } from '../../src/theory/ragaLearn';

export const DATA = join(import.meta.dirname, '..', '..', 'data', 'saraga');
export interface Track { stem: string; slug: string; file: string; hop: number; tonicHz: number; album: string; title: string; raags: string[]; artists: string[]; audio?: string }
export interface Labelled extends Track { answer: number; group: string; curve: PitchCurve }

export function loadManifest(): Track[] {
  const path = join(DATA, 'manifest.json');
  if (!existsSync(path)) throw new Error('No Saraga data. Run: node scripts/ragas/fetch-saraga.mjs');
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Saraga leaves some raga fields empty although the title names the raga ("Raag Kedar"). */
export const labelOf = (t: Track): string | null => (t.raags.length === 1 ? t.raags[0] : /^raa?ga?\s/i.test(t.title) ? t.title : null);

/** How the app hears concerts was tuned on every other album, so only the rest are a fair test of it. */
export const usedForTuning = (t: Track, all: Track[] = loadManifest()): boolean => [...new Set(all.map((x) => x.album))].sort().indexOf(t.album) % 2 === 0;

const NOTE_SETS = RAGAS.map((r) => new Set(ragaSwaras(r).map(swaraPc)));
/** What the app did before (fitScales): how well each raga's bare note set covers the histogram, blind to order. */
export const noteSetScores = (hist: number[]): number[] =>
  NOTE_SETS.map((s) => hist.reduce((a, v, pc) => a + (s.has(pc) ? v : -v), 0) - 0.04 * [...s].filter((pc) => hist[pc] < 0.015).length - 0.004 * s.size);

/** Middle Sa is MIDI 60 here, because the stored cents are already relative to each recording's tonic. */
export const SA = 60;

export function loadLabelled(): { tracks: Labelled[]; skipped: string[] } {
  const skipped: string[] = [], tracks: Labelled[] = [];
  for (const t of loadManifest()) {
    const label = labelOf(t), raga = label && ragaByName(label);
    if (!raga) { skipped.push(label ?? `(${t.title})`); continue; }
    const b = readFileSync(join(DATA, t.file));
    const cents = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    const midi = Float32Array.from(cents, (c) => (c === -32768 ? NaN : SA + c / 100));
    const times = Float32Array.from(cents, (_, i) => i * t.hop);
    // One singer's album can hold the slow and the fast half of the same performance, so albums stay together.
    tracks.push({ ...t, answer: RAGAS.indexOf(raga), group: t.album, curve: { midi, times } });
  }
  return { tracks, skipped };
}

/** The whole recording, or `seconds` from its middle. */
export function summarize(t: Labelled, seconds?: number): MelodySummary {
  let curve = t.curve;
  if (seconds) {
    const n = Math.round(seconds / t.hop), from = Math.max(0, Math.floor((curve.midi.length - n) / 2));
    curve = { midi: curve.midi.slice(from, from + n), times: curve.times.slice(0, Math.min(n, curve.midi.length - from)) };
  }
  return summarizeMelody(segmentSwaras(curve, SA));
}

const clueRow = (m: MelodySummary, g: Grammar): number[] => { const v = clueValues(m, g); return CLUES.map((c) => v[c]); };

export interface Scored { track: Labelled; order: number[]; shares: number[] }
export function rank(rows: number[][], w: Weights): { order: number[]; shares: number[] } {
  const z = rows.map((r) => r.reduce((a, v, i) => a + v * w[CLUES[i]], 0)), top = Math.max(...z);
  const e = z.map((v) => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0);
  return { order: z.map((_, i) => i).sort((a, b) => z[b] - z[a]), shares: e.map((v) => v / sum) };
}

/** Observed statistics per raga over the given recordings. */
export function pool(items: Array<{ answer: number; seen: Observed }>): Map<number, Observed> {
  const out = new Map<number, Observed>();
  for (const { answer, seen } of items) out.set(answer, addObserved(out.get(answer) ?? emptyObserved(), seen));
  return out;
}

export interface Item { track: Labelled; seen: Observed; /** Clue rows under the written records, for the tested part and for the whole recording. */ base: number[][]; fullBase: number[][]; test: MelodySummary; full: MelodySummary }
export function prepare(tracks: Labelled[], testSeconds?: number): Item[] {
  return tracks.map((track) => {
    const full = summarize(track), test = testSeconds ? summarize(track, testSeconds) : full;
    const base = RECORD_GRAMMARS.map((g) => clueRow(test, g));
    return { track, full, test, seen: observe(full), base, fullBase: test === full ? base : RECORD_GRAMMARS.map((g) => clueRow(full, g)) };
  });
}

/** Clue rows for a recording under grammars adjusted by `learned`; the clues training never changes are reused. */
const adjustedRows = (m: MelodySummary, learned: Map<number, Observed>, prior: number, base: number[][]): number[][] =>
  RECORD_GRAMMARS.map((g, i) => {
    if (!learned.has(i)) return base[i];
    const moved: Partial<Record<Clue, number>> = balanceClues(m, adjust(g, learned.get(i), prior));
    return CLUES.map((c, k) => moved[c] ?? base[i][k]);
  });

/** Trains on `train` with each recording's own album removed from what its raga learned, as it will be when it is new. */
export function trainOn(train: Item[], prior: number): { learned: Map<number, Observed>; weights: Weights } {
  const examples: Example[] = train.map((x) => {
    const learned = pool(train.filter((y) => y.track.group !== x.track.group).map((y) => ({ answer: y.track.answer, seen: y.seen })));
    return { clues: adjustedRows(x.full, learned, prior, x.fullBase), answer: x.track.answer };
  });
  return { learned: pool(train.map((x) => ({ answer: x.track.answer, seen: x.seen }))), weights: fitWeights(examples, DEFAULT_WEIGHTS) };
}

/** Every recording scored by a model that never saw its album. */
export async function heldOut(items: Item[], prior: number): Promise<Scored[]> {
  const groups = [...new Set(items.map((x) => x.track.group))], out: Scored[] = [];
  for (const g of groups) {
    // Lets a test runner breathe: it gives up on a worker that is silent for a minute.
    await new Promise((r) => setTimeout(r, 0));
    const { learned, weights } = trainOn(items.filter((x) => x.track.group !== g), prior);
    for (const x of items.filter((y) => y.track.group === g)) out.push({ track: x.track, ...rank(adjustedRows(x.test, learned, prior, x.base), weights) });
  }
  return out;
}

export const accuracy = (s: Scored[], top = 1): number => s.filter((x) => x.order.slice(0, top).includes(x.track.answer)).length / Math.max(1, s.length);
