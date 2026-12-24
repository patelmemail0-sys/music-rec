// The whole app on real recordings: audio in, Sa and raga out, with nothing given away. Western songs are in it too, to
// see whether the app can tell the two apart. evaluate.ts starts instead from the
// dataset's own pitch tracks and tonics, so the gap to its "10 minutes" row is what the app loses by listening for itself.
//   node scripts/ragas/fetch-western.mjs
//   bun scripts/ragas/evaluate-audio.ts path/to/saraga1.5_hindustani [seconds]
// With `seconds`, only that much from the middle of each recording: 90 is what the song search has to go on.
// Needs ffmpeg and the unpacked dataset. The first run takes a few minutes; what was heard is kept in data/saraga/heard/
// and data/western/heard/ (heard-90/ for excerpts), so a change to the raga engine is scored again in seconds. After a change in src/audio/
// (other than features.ts) everything is heard again.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { analyze } from '../../src/audio/analyze';
import { traditionScores, type TraditionFeatures } from '../../src/audio/features';
import { RAGAS, ragaByName } from '../../src/theory/ragas';
import { confidenceOf, phraseEvidence, type RagaModel } from '../../src/theory/ragaFit';
import { RAGA_MODEL, modelFrom } from '../../src/theory/ragas/model';
import { readRaga } from '../../src/theory/readRaga';
import type { KeyEstimate } from '../../src/theory/key';
import { COMPMUSIC, FOLDS, dealPerformers, loadConcerts } from './compmusic';
import { DATA, labelOf, loadManifest, usedForTuning, type Track } from './saraga';

const RATE = 22050;
const [folder, seconds, part] = process.argv.slice(2), excerpt = Number(seconds ?? 0);
/** The app analyses the first ten minutes (decodeToMono). */
const SECONDS = excerpt || 600, HEARD = excerpt ? `heard-${excerpt}` : 'heard';
const WORKERS = 5;
const WESTERN = join(DATA, '..', 'western');
// Each concert is judged by the model that never heard its performer: the fold without them, or the app's own when they are not in it.
const read = (f: string) => modelFrom(JSON.parse(readFileSync(f, 'utf8'))), folds = Array.from({ length: FOLDS }, (_, i) => read(join(COMPMUSIC, `fold-${i}.json`))), { heardIn } = dealPerformers(loadConcerts());
const modelFor = (t: Track): RagaModel => { const f = heardIn(`${t.artists.join(' ')} ${t.album}`); return f.length ? folds[f[0]] : RAGA_MODEL; };

// Marks what was heard with the code that heard it. The rule in features.ts judges what was heard and does not change it.
const AUDIO = join(import.meta.dirname, '..', '..', 'src', 'audio'), CODE = createHash('sha1').update(readdirSync(AUDIO).filter((f) => f !== 'features.ts').sort().map((f) => readFileSync(join(AUDIO, f), 'utf8')).join()).digest('hex').slice(0, 12);

interface Heard { code: string; hop: number; midi: number[]; tanpura: number[]; keys: KeyEstimate[]; features: TraditionFeatures; tuning: number }
interface Recording { file: string; heard: string }
interface Song { id: number; group: string; artist: string; title: string }

if (!folder || !existsSync(folder)) throw new Error('Give the unpacked saraga1.5_hindustani folder.');
const tracks = loadManifest().filter((t) => labelOf(t));
const songs = (JSON.parse(readFileSync(join(import.meta.dirname, 'western.json'), 'utf8')) as Song[]).map((s, i) => ({ ...s, tuned: i % 2 === 0, file: join(WESTERN, `${s.id}.mp3`), heard: join(WESTERN, HEARD, `${s.id}.json`) }));
const concerts = tracks.map((t) => {
  const base = join(dirname(resolve(folder)), t.stem), file = [`${base}.mp3.mp3`, `${base}.mp3`].find((f) => existsSync(f));
  if (!file) throw new Error(`no audio for ${t.stem}`);
  return { t, file, heard: join(DATA, HEARD, `${t.slug}.json`) };
});
// Half the songs are not a fair sample, so it is all of them or none.
const withSongs = songs.every((s) => existsSync(s.file));
const all: Recording[] = [...concerts, ...(withSongs ? songs : [])];

function listen({ file, heard: path }: Recording): void {
  const length = excerpt && Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout), from = excerpt && Math.max(0, (length - excerpt) / 2);
  const { stdout: b, status, stderr } = spawnSync('ffmpeg', ['-v', 'error', '-ss', String(from), '-t', String(SECONDS), '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 2 ** 30 });
  if (status !== 0) throw new Error(`ffmpeg failed on ${file}: ${stderr}`);
  const r = analyze(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), RATE);
  const heard: Heard = {
    code: CODE, hop: r.leadCurve.times[1] - r.leadCurve.times[0], midi: Array.from(r.leadCurve.midi, (v) => (Number.isNaN(v) ? -1 : Math.round(v * 1000) / 1000)),
    tanpura: r.tanpura, keys: r.keys, features: r.features, tuning: r.tuningOffsetCents,
  };
  writeFileSync(`${path}.part`, JSON.stringify(heard)); renameSync(`${path}.part`, path);
}

// The mark comes first in the file, so the rest need not be read.
const current = (r: Recording) => existsSync(r.heard) && readFileSync(r.heard, 'latin1').startsWith(`{"code":"${CODE}"`);
const todo = all.filter((r) => !current(r));
for (const r of all) mkdirSync(dirname(r.heard), { recursive: true });
// Shares are cut from the full list, which stays the same while other workers finish files.
if (part !== undefined) { all.filter((r, i) => i % WORKERS === Number(part) && !current(r)).forEach(listen); process.exit(0); }
if (todo.length) {
  console.log(`listening to ${todo.length} recordings`);
  await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<void>((done, fail) => {
    spawn(process.execPath, [import.meta.filename, folder, String(excerpt), String(i)], { stdio: 'inherit' }).on('exit', (code) => (code === 0 ? done() : fail(new Error(`worker ${i} failed`))));
  })));
}

// ------------------------------------------------------------------ what the app would show, decided as App.tsx does
function show(r: Recording, model = RAGA_MODEL) {
  const h: Heard = JSON.parse(readFileSync(r.heard, 'utf8')), midi = Float32Array.from(h.midi, (v) => (v < 0 ? NaN : v));
  const fit = readRaga({ leadCurve: { midi, times: midi.map((_, i) => i * h.hop) }, tanpura: h.tanpura, keys: h.keys }, model), s = traditionScores(h.features, midi.length * h.hop, phraseEvidence(fit, model));
  return { h, fit, indian: s.indian > s.western };
}
const rows = concerts.map((c) => {
  const { t } = c, { h, fit, indian } = show(c, modelFor(t)), top = fit.matches[0], truth = ragaByName(labelOf(t)!), keyPc = h.keys[0].tonicPc;
  const sa = 69 + 12 * Math.log2(t.tonicHz / 440) - h.tuning / 100, near = (pc: number) => { const d = (((pc - sa) % 12) + 12) % 12; return Math.min(d, 12 - d) < 0.6; };
  const rank = truth ? fit.matches.findIndex((m) => m.raga === truth) : -1;
  return { t, truth, top, rank, indian, saRight: near(fit.saPc), keyRight: near(keyPc), confidence: top ? confidenceOf(top) : 'none', tuned: usedForTuning(t) };
});
const of = (n: number, all: number) => `${n} of ${all} (${Math.round((100 * n) / all)}%)`;
const count = <T,>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length;
console.log(`${excerpt ? `${SECONDS} seconds from the middle` : `The first ${SECONDS / 60} minutes`} of ${rows.length} concerts, against ${RAGAS.length} ragas`);
const guessed = withSongs ? songs.map((x) => ({ ...x, indian: show(x).indian })) : [];
if (!withSongs) console.log('Without the Western songs: fetch-western.mjs gets them.');
for (const [name, set] of [['albums never used for tuning', rows.filter((r) => !r.tuned)], ['albums used for tuning', rows.filter((r) => r.tuned)], ['all', rows]] as const) {
  const known = set.filter((r) => r.truth);
  console.log(`\n${name}: ${set.length} concerts, ${known.length} in a raga the app knows`);
  console.log(`  raga named correctly      ${of(count(known, (r) => r.rank === 0), known.length)}; in the top three ${of(count(known, (r) => r.rank >= 0 && r.rank < 3), known.length)}`);
  console.log(`  Sa found                  ${of(count(set, (r) => r.saRight), set.length)}; by the key finder alone ${of(count(set, (r) => r.keyRight), set.length)}`);
  console.log(`  guessed to be Indian      ${of(count(set, (r) => r.indian), set.length)}`);
  const tunes = guessed.filter((g) => name === 'all' || g.tuned === (name === 'albums used for tuning'));
  if (withSongs) console.log(`  songs guessed Western     ${of(count(tunes, (g) => !g.indian), tunes.length)}`);
}
const known = rows.filter((r) => r.truth), unknown = rows.filter((r) => !r.truth);
console.log('\nlabel on the card: right, wrong, and shown for a raga the app does not know');
for (const c of ['clear', 'likely', 'tentative', 'unclear', 'none']) { const k = known.filter((r) => r.confidence === c); console.log(`  ${c.padEnd(10)} ${count(k, (r) => r.rank === 0)}, ${count(k, (r) => r.rank !== 0)}, ${count(unknown, (r) => r.confidence === c)}`); }
console.log('\nmisses');
for (const r of known.filter((x) => x.rank !== 0)) console.log(`  ${r.truth!.name} heard as ${r.top?.raga.name ?? 'nothing'}${r.top ? ` ${Math.round(100 * r.top.share)}% ${r.confidence}` : ''}${r.saRight ? '' : ', Sa differs from the dataset'}  [${r.t.title}]`);
if (withSongs) {
  console.log('\nguessed wrong');
  for (const r of rows.filter((x) => !x.indian)) console.log(`  concert taken for Western: ${r.t.title}${r.tuned ? ' (tuning)' : ''}`);
  for (const g of guessed.filter((x) => x.indian)) console.log(`  song taken for Indian: ${g.artist}, ${g.title}, ${g.group}${g.tuned ? ' (tuning)' : ''}`);
}
