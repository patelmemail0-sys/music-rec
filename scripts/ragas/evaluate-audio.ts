// The whole app on real concerts: audio in, Sa and raga out, with nothing given away. evaluate.ts starts instead from the
// dataset's own pitch tracks and tonics, so the gap to its "10 minutes" row is what the app loses by listening for itself.
//   bun scripts/ragas/evaluate-audio.ts path/to/saraga1.5_hindustani
// Needs ffmpeg and the unpacked dataset. The first run takes a few minutes; what was heard is kept in data/saraga/heard/,
// so a change to the raga engine is scored again in seconds. Delete that folder after changing anything in src/audio/.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { analyze } from '../../src/audio/analyze';
import { traditionScores, type TraditionFeatures } from '../../src/audio/features';
import { RAGAS, ragaByName } from '../../src/theory/ragas';
import { confidenceOf, phraseEvidence } from '../../src/theory/ragaFit';
import { modelFrom } from '../../src/theory/ragaLearn';
import { readRaga } from '../../src/theory/readRaga';
import type { KeyEstimate } from '../../src/theory/key';
import { bestPerTradition, fitScales, pentatonicCoverage } from '../../src/theory/scaleFit';
import { DATA, labelOf, loadManifest, usedForTuning, type Track } from './saraga';

const RATE = 22050;
/** The app analyses the first ten minutes (decodeToMono). */
const SECONDS = 600;
const WORKERS = 5;
const HEARD = join(DATA, 'heard');
// The same choice src/theory/ragas/model.ts makes: the written records, plus learned.json when there is one.
const LEARNED = join(import.meta.dirname, '..', '..', 'src', 'theory', 'ragas', 'learned.json');
const MODEL = modelFrom(existsSync(LEARNED) ? JSON.parse(readFileSync(LEARNED, 'utf8')) : null);

interface Heard { hop: number; midi: number[]; chroma: number[]; keys: KeyEstimate[]; features: TraditionFeatures; chroma24: number[]; tuning: number }

const [folder, part] = process.argv.slice(2);
if (!folder || !existsSync(folder)) throw new Error('Give the unpacked saraga1.5_hindustani folder.');
const tracks = loadManifest().filter((t) => labelOf(t));
const cache = (t: Track) => join(HEARD, `${t.slug}.json`);

function listen(t: Track): void {
  const base = join(dirname(resolve(folder)), t.stem), file = [`${base}.mp3.mp3`, `${base}.mp3`].find((f) => existsSync(f));
  if (!file) throw new Error(`no audio for ${t.stem}`);
  const { stdout: b, status, stderr } = spawnSync('ffmpeg', ['-v', 'error', '-t', String(SECONDS), '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 2 ** 30 });
  if (status !== 0) throw new Error(`ffmpeg failed on ${file}: ${stderr}`);
  const r = analyze(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), RATE);
  // The drone is judged on about 4000 frames, so only those are kept.
  const { frames, data } = r.chromagram, every = Math.max(1, Math.floor(frames / 4000));
  const heard: Heard = {
    hop: r.leadCurve.times[1] - r.leadCurve.times[0], midi: Array.from(r.leadCurve.midi, (v) => (Number.isNaN(v) ? -1 : Math.round(v * 1000) / 1000)),
    chroma: Array.from(data).filter((_, i) => Math.floor(i / 12) % every === 0).map((v) => Math.round(v * 1e4) / 1e4),
    keys: r.keys, features: r.features, chroma24: Array.from(r.chroma24), tuning: r.tuningOffsetCents,
  };
  writeFileSync(`${cache(t)}.part`, JSON.stringify(heard)); renameSync(`${cache(t)}.part`, cache(t));
}

const todo = tracks.filter((t) => !existsSync(cache(t)));
mkdirSync(HEARD, { recursive: true });
// Shares are cut from the full list, which stays the same while other workers finish files.
if (part !== undefined) { tracks.filter((t, i) => i % WORKERS === Number(part) && !existsSync(cache(t))).forEach(listen); process.exit(0); }
if (todo.length) {
  console.log(`listening to ${todo.length} recordings`);
  await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<void>((done, fail) => {
    spawn(process.execPath, [import.meta.filename, folder, String(i)], { stdio: 'inherit' }).on('exit', (code) => (code === 0 ? done() : fail(new Error(`worker ${i} failed`))));
  })));
}

// ------------------------------------------------------------------ what the app would show, decided as App.tsx does
const rows = tracks.map((t) => {
  const h: Heard = JSON.parse(readFileSync(cache(t), 'utf8')), truth = ragaByName(labelOf(t)!);
  const midi = Float32Array.from(h.midi, (v) => (v < 0 ? NaN : v)), keyPc = h.keys[0].tonicPc;
  const fit = readRaga({ leadCurve: { midi, times: midi.map((_, i) => i * h.hop) }, chromagram: { frames: h.chroma.length / 12, hop: 0, sampleRate: RATE, data: Float32Array.from(h.chroma) }, keys: h.keys }, MODEL), top = fit.matches[0];
  const scales = fitScales(h.chroma24).filter((m) => m.tonicPc === keyPc), five = bestPerTradition(scales, 3).western[0]?.scale.degrees.length === 5 ? 1 : 0;
  const s = traditionScores(h.features, Math.max(0, pentatonicCoverage(scales) - 0.15) * (0.6 + 0.4 * five), phraseEvidence(fit, MODEL));
  const sa = 69 + 12 * Math.log2(t.tonicHz / 440) - h.tuning / 100, near = (pc: number) => { const d = (((pc - sa) % 12) + 12) % 12; return Math.min(d, 12 - d) < 0.6; };
  const rank = truth ? fit.matches.findIndex((m) => m.raga === truth) : -1;
  return { t, truth, top, rank, indian: s.indian > s.western, saRight: near(fit.saPc), keyRight: near(keyPc), confidence: top ? confidenceOf(top) : 'none', tuned: usedForTuning(t) };
});
const of = (n: number, all: number) => `${n} of ${all} (${Math.round((100 * n) / all)}%)`;
const count = <T,>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length;
console.log(`The first ${SECONDS / 60} minutes of ${rows.length} concerts, against ${RAGAS.length} ragas, ${existsSync(LEARNED) ? 'with learned.json' : 'written records only'}`);
for (const [name, set] of [['albums never used for tuning', rows.filter((r) => !r.tuned)], ['albums used for tuning', rows.filter((r) => r.tuned)], ['all', rows]] as const) {
  const known = set.filter((r) => r.truth);
  console.log(`\n${name}: ${set.length} concerts, ${known.length} in a raga the app knows`);
  console.log(`  raga named correctly      ${of(count(known, (r) => r.rank === 0), known.length)}; in the top three ${of(count(known, (r) => r.rank >= 0 && r.rank < 3), known.length)}`);
  console.log(`  Sa found                  ${of(count(set, (r) => r.saRight), set.length)}; by the key finder alone ${of(count(set, (r) => r.keyRight), set.length)}`);
  console.log(`  guessed to be Indian      ${of(count(set, (r) => r.indian), set.length)}`);
}
const known = rows.filter((r) => r.truth), unknown = rows.filter((r) => !r.truth);
console.log('\nlabel on the card: right, wrong, and shown for a raga the app does not know');
for (const c of ['clear', 'likely', 'tentative', 'none']) { const k = known.filter((r) => r.confidence === c); console.log(`  ${c.padEnd(10)} ${count(k, (r) => r.rank === 0)}, ${count(k, (r) => r.rank !== 0)}, ${count(unknown, (r) => r.confidence === c)}`); }
console.log('\nmisses');
for (const r of known.filter((x) => x.rank !== 0)) console.log(`  ${r.truth!.name} heard as ${r.top?.raga.name ?? 'nothing'}${r.top ? ` ${Math.round(100 * r.top.share)}% ${r.confidence}` : ''}${r.saRight ? '' : ', Sa differs from the dataset'}  [${r.t.title}]`);
