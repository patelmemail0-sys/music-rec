// The Saraga concerts the app is tested on, never trained on: labels, pitch tracks and melody summaries.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PitchCurve } from '../../src/audio/types';
import { segmentSwaras } from '../../src/audio/swara';
import { RAGAS, ragaByName } from '../../src/theory/ragas';
import { ragaSwaras, swaraPc } from '../../src/theory/ragas/schema';
import { summarizeMelody, type MelodySummary } from '../../src/theory/ragaFit';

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
