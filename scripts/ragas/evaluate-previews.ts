// What someone searching the app gets: iTunes previews whose title names their raga, heard and judged as the app does it.
//   bun scripts/ragas/evaluate-previews.ts          # scores what is in data/previews
//   bun scripts/ragas/evaluate-previews.ts fetch    # first looks for up to eight performers per raga; slow, to be polite to Apple
// The audio is heard in memory and never saved; only the melody line and the measurements are kept. A title can be wrong, so
// even a perfect answer would miss a few. Half the performers were used to choose settings; only the other half is a fair test.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyze, type AnalysisResult } from '../../src/audio/analyze';
import { RAGAS, ragaById } from '../../src/theory/ragas';
import { confidenceOf, type RagaModel } from '../../src/theory/ragaFit';
import { RAGA_MODEL, modelFrom } from '../../src/theory/ragas/model';
import { readRaga } from '../../src/theory/readRaga';
import { longPreviewUrl } from '../../electron/long-preview.cjs';
import { COMPMUSIC, FOLDS, dealPerformers, loadConcerts } from './compmusic';

const PREVIEWS = join(import.meta.dirname, '..', '..', 'data', 'previews'), RATE = 22050, PER_RAGA = 8;
interface Preview { raga: string; title: string; artist: string; hop: number; midi: number[]; tanpura: number[]; keys: AnalysisResult['keys'] }
interface Song { trackId: number; trackName: string; artistName: string; trackTimeMillis: number }
const plain = (s: string) => ` ${s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim()} `;
/** Words that say a title is about another raga, a medley or a Carnatic piece. */
const OTHER = 'paraj,sohini,sohani,sohni,purvi,poorvi,gauri,gaud,gaur,gawti,maru,chandrakauns,jogkauns,jogiya,jogia,megh,sur malhar,ramdasi,nat,anand,shyam,desi,gujari,gujri,gurjari,adana,nayaki,shahana,kanhra,kaunsi,hindol,kalavati,kalawati,tilang,gorakh,saraswati,bhatiyar,vibhas,bibhas,ramkali,nand,mishra,misra,mala,malika,ragamala,jaldhar,basanti,sindhu,sindhi,sampoorna,jait,devgiri,khambavati,chhayanat,chayanat,gara,manj,maand,mand,asavari,lalit pancham,ragam,kriti,varnam,adi tala,adi talam,hamir kalyani,mix,remix,lofi,lo fi'.split(',');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchPreviews(): Promise<void> {
  const namesOf = (r: (typeof RAGAS)[number]) => [r.name, ...(r.aliases ?? [])].map((n) => plain(n).trim());
  for (const raga of RAGAS) {
    const names = namesOf(raga), others = [...RAGAS.filter((r) => r !== raga).flatMap(namesOf), ...OTHER].filter((n) => !names.some((m) => ` ${m} `.includes(` ${n} `)));
    const seen = new Set<string>(), songs: Song[] = [];
    for (const term of [`raga ${raga.name}`, `raag ${raga.aliases?.[0] ?? raga.name}`]) {
      const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=100`);
      await wait(6000);
      if (!res.ok) { console.log(`${term}: Apple answered ${res.status}`); continue; }
      for (const s of ((await res.json()) as { results: Song[] }).results) {
        const title = plain(s.trackName), who = plain(s.artistName.split(/[,&]/)[0]).replace(/ (pandit|pt|ustad|dr|vidushi) /g, ' ').trim();
        if (s.trackTimeMillis < 180_000 || seen.has(who) || !/ raa?g(a|as)? /.test(title) || !names.some((n) => title.includes(` ${n} `)) || others.some((n) => title.includes(` ${n} `))) continue;
        seen.add(who); songs.push(s);
      }
    }
    let kept = 0;
    for (const s of songs) {
      if (kept >= PER_RAGA) break;
      const file = join(PREVIEWS, `${raga.id}-${s.trackId}.json`);
      if (existsSync(file)) { kept++; continue; }
      const url = await longPreviewUrl(String(s.trackId));
      await wait(500);
      if (!url) continue;
      const { stdout: b } = spawnSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { input: Buffer.from(await (await fetch(url)).arrayBuffer()), maxBuffer: 2 ** 28 });
      const audio = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
      if (audio.length < 60 * RATE) continue;
      const a = analyze(audio, RATE), { times, midi } = a.leadCurve;
      const p: Preview = { raga: raga.id, title: s.trackName, artist: s.artistName, hop: times[1] - times[0], midi: Array.from(midi, (v) => (Number.isNaN(v) ? -1 : +v.toFixed(3))), tanpura: a.tanpura, keys: a.keys };
      writeFileSync(file, JSON.stringify(p)); kept++;
    }
    console.log(`${raga.name}: ${kept}`);
  }
}

mkdirSync(PREVIEWS, { recursive: true });
if (process.argv[2] === 'fetch') await fetchPreviews();
const { heardIn } = dealPerformers(loadConcerts()), folds = Array.from({ length: FOLDS }, (_, i) => modelFrom(JSON.parse(readFileSync(join(COMPMUSIC, `fold-${i}.json`), 'utf8'))));
const half = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 2; };
const rows = readdirSync(PREVIEWS).filter((f) => f.endsWith('.json')).flatMap((f) => {
  const p: Preview = JSON.parse(readFileSync(join(PREVIEWS, f), 'utf8')), heard = heardIn(p.artist);
  // Two credited performers in different groups: no model is new to both.
  if (heard.length > 1) return [];
  const model: RagaModel = heard.length ? folds[heard[0]] : RAGA_MODEL, midi = Float32Array.from(p.midi, (v) => (v < 0 ? NaN : v));
  const fit = readRaga({ leadCurve: { midi, times: midi.map((_, i) => i * p.hop) }, tanpura: p.tanpura, keys: p.keys }, model), [top] = fit.matches;
  return [{ p, top, rank: fit.matches.findIndex((m) => m.raga.id === p.raga), recorded: model.melodies!.ragas.has(p.raga), tuned: half(p.artist) === 0, label: top ? confidenceOf(top) : 'unclear' }];
});
const pct = (n: number, all: number) => `${n} of ${all} (${Math.round((100 * n) / Math.max(1, all))}%)`;
for (const [name, set] of [['performers never used to choose settings', rows.filter((r) => !r.tuned)], ['performers used to choose settings', rows.filter((r) => r.tuned)], ['all', rows]] as const) {
  console.log(`\n${name}: ${set.length} previews of ${new Set(set.map((r) => r.p.raga)).size} ragas`);
  for (const [kind, q] of [['all ragas', set], ['with recordings', set.filter((r) => r.recorded)], ['written record only', set.filter((r) => !r.recorded)]] as const)
    console.log(`  ${kind.padEnd(20)} right ${pct(q.filter((r) => r.rank === 0).length, q.length)}, in the top three ${pct(q.filter((r) => r.rank >= 0 && r.rank < 3).length, q.length)}`);
  console.log(`  label, right and wrong: ${['clear', 'likely', 'tentative', 'unclear'].map((l) => `${l} ${set.filter((r) => r.label === l && r.rank === 0).length} and ${set.filter((r) => r.label === l && r.rank !== 0).length}`).join(', ')}`);
}
console.log('\nmisses, with the share shown');
for (const r of rows.filter((x) => x.rank !== 0)) console.log(`  ${ragaById(r.p.raga)!.name} as ${r.top?.raga.name ?? 'nothing'} ${Math.round(100 * (r.top?.share ?? 0))}% ${r.label}, true raga ranked ${r.rank + 1}  [${r.p.title}, ${r.p.artist}]`);
