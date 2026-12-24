// Raga identification from the datasets' own pitch tracks and tonics, so without what the app loses by listening for itself.
//   bun scripts/ragas/evaluate.ts
// The 300 concerts the app learns from are judged by models that never heard their performer. Saraga is never learned from.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAGAS, ragaById, type Raga } from '../../src/theory/ragas';
import type { PitchCurve } from '../../src/audio/types';
import { RECORD_MODEL, confidenceOf, fitRagas, type RagaModel } from '../../src/theory/ragaFit';
import { RAGA_MODEL, modelFrom } from '../../src/theory/ragas/model';
import { COMPMUSIC, FOLDS, curveOf, dealPerformers, lengthOf, loadConcerts } from './compmusic';
import { loadLabelled, noteSetScores } from './saraga';

const concerts = loadConcerts(), { foldOf, heardIn } = dealPerformers(concerts), folds = Array.from({ length: FOLDS }, (_, i) => modelFrom(JSON.parse(readFileSync(join(COMPMUSIC, `fold-${i}.json`), 'utf8'))));
interface Test { raga: Raga; length: number; cut: (from: number, seconds: number) => PitchCurve; model: RagaModel }
const learnedFrom: Test[] = concerts.map((c) => ({ raga: ragaById(c.raga)!, length: lengthOf(c), cut: (from, seconds) => curveOf(c, from, seconds), model: folds[foldOf.get(c.artist)!] }));
const saraga: Test[] = loadLabelled().tracks.map((t) => {
  const f = heardIn(`${t.artists.join(' ')} ${t.album}`), at = (s: number) => Math.round(s / t.hop);
  return { raga: RAGAS[t.answer], length: t.curve.midi.length * t.hop, cut: (from, seconds) => ({ midi: t.curve.midi.slice(at(from), at(from + seconds)), times: t.curve.times.slice(0, at(seconds)) }), model: f.length ? folds[f[0]] : RAGA_MODEL };
});
const pct = (n: number, all: number) => `${n}/${all} (${((100 * n) / all).toFixed(0)}%)`;

console.log(`${RAGAS.length} ragas to choose from; Sa is given`);
for (const [name, tests] of [['the 300 concerts, by models that never heard the performer', learnedFrom], ['Saraga, never learned from', saraga]] as const) {
  console.log(`\n${name}`);
  for (const [length, seconds] of [['first 10 minutes', 600], ['90 s from the middle', 90]] as const) {
    const misses = new Map<string, number>(), labels = new Map<string, [number, number]>();
    let note = 0, written = 0, first = 0, three = 0;
    for (const x of tests) {
      const curve = x.cut(seconds === 90 ? Math.max(0, x.length / 2 - 45) : 0, seconds), is = (r?: Raga) => Number(r === x.raga);
      const byRecord = fitRagas(curve, { saPc: 0, model: RECORD_MODEL }), fit = fitRagas(curve, { saPc: 0, model: x.model }), z = noteSetScores(fit.summary.hist), [top] = fit.matches;
      note += is(RAGAS[z.indexOf(Math.max(...z))]); written += is(byRecord.matches[0]?.raga); first += is(top?.raga); three += Number(fit.matches.slice(0, 3).some((m) => m.raga === x.raga));
      if (!top) continue;
      const l = labels.get(confidenceOf(top)) ?? [0, 0]; l[top.raga === x.raga ? 0 : 1]++; labels.set(confidenceOf(top), l);
      if (top.raga !== x.raga) { const k = `${x.raga.name} as ${top.raga.name}`; misses.set(k, (misses.get(k) ?? 0) + 1); }
    }
    console.log(`  ${length.padEnd(21)} note sets ${pct(note, tests.length)}   written records ${pct(written, tests.length)}   with recordings ${pct(first, tests.length)}, in the top three ${pct(three, tests.length)}`);
    console.log(`    label, right and wrong: ${['clear', 'likely', 'tentative', 'unclear'].map((c) => `${c} ${(labels.get(c) ?? [0, 0]).join(' and ')}`).join(', ')}`);
    console.log(`    misses: ${[...misses].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => (n > 1 ? `${k} ${n}` : k)).join(', ')}`);
  }
}
