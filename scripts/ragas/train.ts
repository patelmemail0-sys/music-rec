// Learns what each raga sounds like (src/theory/ragaMelody.ts) from the concerts in data/compmusic and the song previews in
// data/previews.
//   bun scripts/ragas/train.ts
// Writes src/theory/ragas/melodies.json from all of them, and data/compmusic/fold-N.json from everyone but the performers in
// group N (performers.ts). The evaluate scripts use the folds, so no song is ever judged by a model that heard its performer.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { BINS, melodyMap, packMap, turnMap, type MelodiesFile } from '../../src/theory/ragaMelody';
import { KEY_WEIGHT, RECORD_MODEL, TANPURA_WEIGHT, fitRagas } from '../../src/theory/ragaFit';
import { COMPMUSIC, curveOf, lengthOf, loadConcerts, type Concert } from './compmusic';
import { FOLDS, everyone, namesIn } from './performers';
import { leadOf, loadPreviews, type Preview } from './previews';

const CELLS = BINS * BINS;
export const LEARNING = {
  /** Each concert is heard whole and in this many pieces of these lengths, because the app often has ninety seconds to go on. */
  pieces: 4, lengths: [60, 90, 90, 240],
  /** How often a preview is heard for each time a concert is, whole and in part. */
  previewWhole: 1, previewPart: 3, partSeconds: 45,
  rounds: 6, rate: 9, decay: 0.02, start: 12, startBias: -4,
};

/** A repeatable random number, so the same music always gives the same file. */
function dice(seed: number) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

/**
 * Sa of a preview, given the raga its title names: where the tanpura and the raga's written record agree best. Knowing the
 * raga settles most of the doubt the app has when it must find both.
 */
export function saOf(p: Preview): number | null {
  const curve = leadOf(p); let best = -Infinity, sa: number | null = null;
  for (let pc = 0; pc < 12; pc++) {
    const m = fitRagas(curve, { saPc: pc, model: RECORD_MODEL }).matches.find((x) => x.raga.id === p.raga); if (!m) continue;
    const key = Math.max(...p.keys.filter((k) => k.tonicPc === pc).map((k) => k.correlation)), belief = TANPURA_WEIGHT * p.tanpura[pc] + KEY_WEIGHT * key + RECORD_MODEL.sureness * m.score;
    if (belief > best) { best = belief; sa = pc; }
  }
  return sa;
}

export interface Learned { ragas: string[]; mean: Float32Array; weights: Float32Array[]; bias: number[] }
export function learn(concerts: Concert[], previews: Preview[], o = LEARNING): Learned {
  const ragas = [...new Set([...concerts, ...previews].map((c) => c.raga))].sort(), rand = dice(11), examples: Array<{ x: Float32Array; y: number }> = [];
  for (const c of concerts) {
    const total = lengthOf(c), y = ragas.indexOf(c.raga);
    const cuts: Array<[number, number]> = [[0, Infinity], ...Array.from({ length: o.pieces }, (_, i): [number, number] => { const l = Math.min(total, o.lengths[i % o.lengths.length]); return [rand() * (total - l), l]; })];
    // melodyMap takes C as zero and these curves have Sa on C.
    for (const [from, seconds] of cuts) { const x = melodyMap(curveOf(c, from, seconds)); if (x) examples.push({ x, y }); }
  }
  for (const p of previews) {
    const sa = saOf(p), curve = leadOf(p), y = ragas.indexOf(p.raga); if (sa === null) continue;
    const whole = melodyMap(curve); if (whole) { const x = turnMap(whole, sa); for (let i = 0; i < o.previewWhole; i++) examples.push({ x, y }); }
    for (let i = 0; i < o.previewPart; i++) {
      const n = Math.round(o.partSeconds / p.hop), from = Math.floor(rand() * Math.max(0, curve.midi.length - n)), x = melodyMap({ midi: curve.midi.slice(from, from + n), times: curve.times.slice(0, n) });
      if (x) examples.push({ x: turnMap(x, sa), y });
    }
  }
  const mean = new Float32Array(CELLS), typical = ragas.map(() => new Float32Array(CELLS)), count = new Array<number>(ragas.length).fill(0);
  for (const { x, y } of examples) { count[y]++; for (let i = 0; i < CELLS; i++) { mean[i] += x[i] / examples.length; typical[y][i] += x[i]; } }
  const weights = typical.map((t, r) => t.map((v, i) => o.start * (v / count[r] - mean[i]))), bias = ragas.map(() => o.startBias);
  const order = examples.map((_, i) => i), steps = o.rounds * examples.length;
  let step = 0;
  for (let round = 0; round < o.rounds; round++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const id of order) {
      const { x, y } = examples[id], rate = o.rate * (0.5 + 0.5 * Math.cos((Math.PI * step++) / steps));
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
    for (const w of weights) for (let i = 0; i < CELLS; i++) w[i] *= 1 - o.decay;
  }
  return { ragas, mean, weights, bias };
}

function fileFrom(concerts: Concert[], previews: Preview[]): MelodiesFile {
  const { ragas, mean, weights, bias } = learn(concerts, previews), leads = [...concerts, ...previews].map((x) => ({ raga: x.raga, who: namesIn(x.artist)[0] ?? x.artist }));
  return {
    source: 'Learned from the pitch tracks of the Indian Art Music Raga Recognition Dataset, Music Technology Group, Universitat Pompeu Fabra (Gulati et al., ISMIR 2016), https://zenodo.org/records/7278506, and from the melodies of iTunes song previews',
    licence: 'The dataset is CC BY 4.0, as listed by the mirdata library. The previews are used by the choice of the app\'s owner; Apple\'s terms have not been checked.',
    recordings: concerts.length, previews: previews.length, performers: new Set(leads.map((l) => l.who)).size, mean: packMap(mean),
    ragas: Object.fromEntries(ragas.map((id, r) => [id, { performers: new Set(leads.filter((l) => l.raga === id).map((l) => l.who)).size, bias: +bias[r].toFixed(4), ...packMap(weights[r]) }])),
  };
}

const fileOf = (fold: number) => (fold === FOLDS ? join(import.meta.dirname, '..', '..', 'src', 'theory', 'ragas', 'melodies.json') : join(COMPMUSIC, `fold-${fold}.json`));
if (import.meta.main) {
  const [part] = process.argv.slice(2);
  if (part !== undefined) {
    const { foldsOf, creditOf } = everyone(), fold = Number(part);
    writeFileSync(fileOf(fold), JSON.stringify(fileFrom(loadConcerts().filter((c) => !foldsOf(c.artist).includes(fold)), loadPreviews().filter((p) => !foldsOf(creditOf(p)).includes(fold)))));
  } else {
    await Promise.all(Array.from({ length: FOLDS + 1 }, (_, i) => new Promise<void>((done, fail) => { spawn(process.execPath, [import.meta.filename, String(i)], { stdio: 'inherit' }).on('exit', (code) => (code === 0 ? done() : fail(new Error(`training ${i} failed`)))); })));
    const f: MelodiesFile = JSON.parse(readFileSync(fileOf(FOLDS), 'utf8'));
    console.log(`learned ${Object.keys(f.ragas).length} ragas from ${f.recordings} concerts and ${f.previews} previews by ${f.performers} performers`);
  }
}
