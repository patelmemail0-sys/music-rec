// Song previews whose title names their raga, as a search in the app would find them.
//   bun scripts/ragas/previews.ts     # looks for more; about an hour, at a pace that is polite to Apple
// The audio is heard in memory and never saved; only the melody line and the measurements are kept, outside git. The first
// eight performers of each raga (data/previews) are what the app is tested on. Any more (data/previews/more) are only learned
// from. A title can be wrong, so a few of these are too.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyze } from '../../src/audio/analyze';
import type { AnalysisResult, PitchCurve } from '../../src/audio/types';
import { RAGAS } from '../../src/theory/ragas';
// @ts-expect-error -- plain JavaScript, shared with the Mac app
import { longPreviewUrl } from '../../electron/long-preview.cjs';

export const PREVIEWS = join(import.meta.dirname, '..', '..', 'data', 'previews');
const MORE = join(PREVIEWS, 'more');
export interface Preview { raga: string; title: string; artist: string; hop: number; /** -1 is silence. */ midi: number[]; tanpura: number[]; keys: AnalysisResult['keys']; millis?: number }
export interface StoredPreview extends Preview { file: string; /** One the app is tested on. */ test: boolean }
export function loadPreviews(): StoredPreview[] {
  const from = (dir: string, test: boolean) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => ({ ...(JSON.parse(readFileSync(join(dir, f), 'utf8')) as Preview), file: f, test })) : []);
  return [...from(PREVIEWS, true), ...from(MORE, false)];
}
export function leadOf(p: Preview): PitchCurve {
  const midi = Float32Array.from(p.midi, (v) => (v < 0 ? NaN : v));
  return { midi, times: midi.map((_, i) => i * p.hop) };
}

// ------------------------------------------------------------------ finding them
const RATE = 22050, TESTED = 8, WANTED = 40, WORKERS = 3;
interface Song { trackId: number; trackName: string; artistName: string; trackTimeMillis: number }
const plain = (s: string) => ` ${s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim()} `;
const lead = (artist: string) => plain(artist.split(/[,&/]/)[0]).replace(/ (pandit|pt|ustad|dr|vidushi|begum) /g, ' ').trim();
/** Words that say a title is about another raga, a medley or a Carnatic piece. */
const OTHER = 'paraj,sohini,sohani,sohni,purvi,poorvi,gauri,gaud,gaur,gawti,maru,chandrakauns,jogkauns,jogiya,jogia,megh,sur malhar,ramdasi,nat,anand,shyam,desi,gujari,gujri,gurjari,adana,nayaki,shahana,kanhra,kaunsi,hindol,kalavati,kalawati,tilang,gorakh,saraswati,bhatiyar,vibhas,bibhas,ramkali,nand,mishra,misra,mala,malika,ragamala,jaldhar,basanti,sindhu,sindhi,sampoorna,jait,devgiri,khambavati,chhayanat,chayanat,gara,manj,maand,mand,asavari,lalit pancham,ragam,kriti,varnam,adi tala,adi talam,hamir kalyani,mix,remix,lofi,lo fi'.split(',');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const namesOf = (r: (typeof RAGAS)[number]) => [r.name, ...(r.aliases ?? [])].map((n) => plain(n).trim());

async function songsIn(raga: (typeof RAGAS)[number]): Promise<Song[]> {
  const names = namesOf(raga), others = [...RAGAS.filter((r) => r !== raga).flatMap(namesOf), ...OTHER].filter((n) => !names.some((m) => ` ${m} `.includes(` ${n} `)));
  const all = [raga.name, ...(raga.aliases ?? [])], found = new Map<number, Song>();
  const terms = [`raga ${all[0]}`, `raag ${all[1] ?? all[0]}`, `raag ${all[0]} vocal`, `raga ${all[0]} sitar`, `raag ${all[0]} flute sarod`, ...all.slice(2, 4).map((n) => `raga ${n}`)];
  for (const term of new Set(terms)) {
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=200`).catch(() => null);
    await wait(10_000);
    if (!res?.ok) { console.log(`${term}: Apple answered ${res?.status ?? 'nothing'}`); await wait(20_000); continue; }
    for (const s of ((await res.json()) as { results: Song[] }).results) {
      const title = plain(s.trackName);
      if (s.trackTimeMillis >= 180_000 && / raa?g(a|as)? /.test(title) && names.some((n) => title.includes(` ${n} `)) && !others.some((n) => title.includes(` ${n} `))) found.set(s.trackId, s);
    }
  }
  // New performers first, then second recordings; the same length again is the same recording on another album.
  const times = new Map<string, number[]>(), rounds: Song[][] = [];
  for (const s of found.values()) {
    const who = lead(s.artistName), had = times.get(who) ?? [];
    if (had.some((t) => Math.abs(t - s.trackTimeMillis) < 4000)) continue;
    (rounds[had.length] ??= []).push(s); times.set(who, [...had, s.trackTimeMillis]);
  }
  return rounds.slice(0, 4).flat();
}

async function hear(s: Song, raga: string): Promise<Preview | null> {
  const url = await longPreviewUrl(String(s.trackId));
  await wait(700);
  if (!url) return null;
  const input = Buffer.from(await (await fetch(url)).arrayBuffer());
  const b = await new Promise<Buffer>((done) => { const p = spawn('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']), out: Buffer[] = []; p.stdout.on('data', (d: Buffer) => out.push(d)); p.on('close', () => done(Buffer.concat(out))); p.stdin.on('error', () => {}); p.stdin.end(input); });
  const audio = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 4)));
  if (audio.length < 60 * RATE) return null;
  const a = analyze(audio, RATE), { times, midi } = a.leadCurve;
  return { raga, title: s.trackName, artist: s.artistName, millis: s.trackTimeMillis, hop: times[1] - times[0], midi: Array.from(midi, (v) => (Number.isNaN(v) ? -1 : +v.toFixed(3))), tanpura: a.tanpura, keys: a.keys };
}

async function collect(part: number) {
  // Ragas the app has no concerts of come first.
  const learned = new Set(Object.keys((JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'data', 'compmusic', 'fold-0.json'), 'utf8')) as { ragas: object }).ragas));
  const order = [...RAGAS].sort((a, b) => Number(learned.has(a.id)) - Number(learned.has(b.id)));
  for (const [i, raga] of order.entries()) {
    if (i % WORKERS !== part) continue;
    const stored = loadPreviews().filter((p) => p.raga === raga.id), tested = new Set(stored.filter((p) => p.test).map((p) => lead(p.artist)));
    const has = new Set(stored.map((p) => p.file)); let count = stored.length, tests = stored.filter((p) => p.test).length;
    const songs = await songsIn(raga);
    for (const s of songs) {
      const file = `${raga.id}-${s.trackId}.json`;
      if (count >= WANTED) break;
      if (has.has(file)) continue;
      try {
        const p = await hear(s, raga.id);
        if (!p) continue;
        const test = tests < TESTED && !tested.has(lead(s.artistName));
        writeFileSync(join(test ? PREVIEWS : MORE, file), JSON.stringify(p)); count++;
        if (test) { tests++; tested.add(lead(s.artistName)); }
      } catch (e) { console.log(`${raga.name}: ${s.trackName}: ${(e as Error).message}`); }
    }
    console.log(`${raga.name}: ${songs.length} found, ${count} kept`);
  }
}
if (import.meta.main) {
  mkdirSync(MORE, { recursive: true });
  const [part] = process.argv.slice(2);
  if (part !== undefined) await collect(Number(part));
  else await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise((done) => { spawn(process.execPath, [import.meta.filename, String(i)], { stdio: 'inherit' }).on('exit', done); })));
}
