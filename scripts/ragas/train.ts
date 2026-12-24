// Trains on every labelled Saraga recording and writes src/theory/ragas/learned.json, which the app loads.
//   bun scripts/ragas/train.ts
// evaluate.ts measures the same procedure on held-out albums; never quote accuracy from the recordings used here.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAGAS } from '../../src/theory/ragas';
import type { Learned, Observed } from '../../src/theory/ragaLearn';
import { loadLabelled, prepare, trainOn } from './saraga';
import { PRIOR } from './prior';

const { tracks } = loadLabelled();
const { learned, weights } = trainOn(prepare(tracks), PRIOR);
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const pack = (o: Observed): Observed => ({ tracks: o.tracks, hist: o.hist.map(r3), rests: o.rests.map(r3), steps: o.steps.map(r3), rows: o.rows.map(r3) });
const out: Learned = {
  source: 'Statistics of Saraga 1.5 Hindustani, Music Technology Group, Universitat Pompeu Fabra, https://doi.org/10.5281/zenodo.4301737',
  licence: 'CC BY-NC-SA 4.0: non-commercial use only. Delete this file to run on the written records alone.',
  recordings: tracks.length, albums: new Set(tracks.map((t) => t.group)).size, prior: PRIOR,
  weights: Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, r3(v)])) as Learned['weights'],
  ragas: Object.fromEntries([...learned].sort((a, b) => a[0] - b[0]).map(([i, o]) => [RAGAS[i].id, pack(o)])),
};
writeFileSync(join(import.meta.dirname, '..', '..', 'src', 'theory', 'ragas', 'learned.json'), JSON.stringify(out));
console.log(`trained on ${out.recordings} recordings of ${learned.size} ragas; weights`, out.weights);
