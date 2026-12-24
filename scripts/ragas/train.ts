// Learns from the concerts in data/compmusic what each recorded raga sounds like (src/theory/ragaMelody.ts).
//   bun scripts/ragas/train.ts
// Writes src/theory/ragas/melodies.json from all the concerts, and data/compmusic/fold-N.json from the concerts of everyone
// but the performers in group N. The evaluate scripts use the folds, so no song is ever judged by a model that heard its performer.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { BINS, melodyMap, packMap, turnMap, type MelodiesFile } from '../../src/theory/ragaMelody';
import { SA } from './saraga';
import { COMPMUSIC, FOLDS, curveOf, dealPerformers, lengthOf, loadConcerts, type Concert } from './compmusic';

const CELLS = BINS * BINS;
/** Each concert is heard whole and in eight pieces of these lengths, because the app often has ninety seconds to go on. */
const PIECES = 8, LENGTHS = [60, 90, 90, 240];
const ROUNDS = 8, RATE = 9, DECAY = 0.02, START = 12, START_BIAS = -4;

/** A repeatable random number, so the same concerts always give the same file. */
function dice(seed: number) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

function learn(concerts: Concert[]): MelodiesFile {
  const ragas = [...new Set(concerts.map((c) => c.raga))].sort(), rand = dice(11), examples: Array<{ x: Float32Array; y: number }> = [];
  for (const c of concerts) {
    const total = lengthOf(c), y = ragas.indexOf(c.raga);
    const cuts: Array<[number, number]> = [[0, Infinity], ...Array.from({ length: PIECES }, (_, i): [number, number] => { const l = Math.min(total, LENGTHS[i % LENGTHS.length]); return [rand() * (total - l), l]; })];
    // melodyMap takes C as zero and these curves have Sa on C.
    for (const [from, seconds] of cuts) { const x = melodyMap(curveOf(c, from, seconds)); if (x) examples.push({ x, y }); }
  }
  const mean = new Float32Array(CELLS), typical = ragas.map(() => new Float32Array(CELLS)), count = new Array<number>(ragas.length).fill(0);
  for (const { x, y } of examples) { count[y]++; for (let i = 0; i < CELLS; i++) { mean[i] += x[i] / examples.length; typical[y][i] += x[i]; } }
  const weights = typical.map((t, r) => t.map((v, i) => START * (v / count[r] - mean[i]))), bias = ragas.map(() => START_BIAS);
  const order = examples.map((_, i) => i), steps = ROUNDS * examples.length;
  let step = 0;
  for (let round = 0; round < ROUNDS; round++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const id of order) {
      const { x, y } = examples[id], rate = RATE * (0.5 + 0.5 * Math.cos((Math.PI * step++) / steps));
      // Heard from the right Sa the answer is yes for one raga. From Ma or Pa, the likeliest mistakes, and two other notes it is no for all.
      const turns = [0, rand() < 0.5 ? 5 : 7];
      while (turns.length < 4) { const k = 1 + Math.floor(rand() * 11); if (!turns.includes(k)) turns.push(k); }
      for (const k of turns) {
        const t = turnMap(x, k);
        for (let i = 0; i < CELLS; i++) t[i] -= mean[i];
        weights.forEach((w, r) => {
          let z = bias[r];
          for (let i = 0; i < CELLS; i++) z += w[i] * t[i];
          const wrong = 1 / (1 + Math.exp(-z)) - (k === 0 && r === y ? 1 : 0);
          if (Math.abs(wrong) < 2e-3) return;
          for (let i = 0; i < CELLS; i++) w[i] -= rate * wrong * t[i];
          bias[r] -= 0.02 * rate * wrong;
        });
      }
    }
    for (const w of weights) for (let i = 0; i < CELLS; i++) w[i] *= 1 - DECAY;
  }
  const performersOf = (r: string) => new Set(concerts.filter((c) => c.raga === r).map((c) => c.artist)).size;
  return {
    source: 'Learned from the pitch tracks of the Indian Art Music Raga Recognition Dataset, Music Technology Group, Universitat Pompeu Fabra (Gulati et al., ISMIR 2016), https://zenodo.org/records/7278506',
    licence: 'CC BY 4.0, as listed by the mirdata library',
    recordings: concerts.length, performers: new Set(concerts.map((c) => c.artist)).size, mean: packMap(mean),
    ragas: Object.fromEntries(ragas.map((id, r) => [id, { performers: performersOf(id), bias: +bias[r].toFixed(4), ...packMap(weights[r]) }])),
  };
}

const fileOf = (fold: number) => (fold === FOLDS ? join(import.meta.dirname, '..', '..', 'src', 'theory', 'ragas', 'melodies.json') : join(COMPMUSIC, `fold-${fold}.json`));
const [part] = process.argv.slice(2);
if (part !== undefined) {
  const all = loadConcerts(), { foldOf } = dealPerformers(all), fold = Number(part);
  writeFileSync(fileOf(fold), JSON.stringify(learn(all.filter((c) => foldOf.get(c.artist) !== fold))));
} else {
  await Promise.all(Array.from({ length: FOLDS + 1 }, (_, i) => new Promise<void>((done, fail) => { spawn(process.execPath, [import.meta.filename, String(i)], { stdio: 'inherit' }).on('exit', (code) => (code === 0 ? done() : fail(new Error(`training ${i} failed`)))); })));
  const f: MelodiesFile = JSON.parse(readFileSync(fileOf(FOLDS), 'utf8'));
  console.log(`learned ${Object.keys(f.ragas).length} ragas from ${f.recordings} concerts by ${f.performers} performers; Sa at MIDI ${SA}`);
}
