// The concerts the app learns ragas from: 300 recordings, ten in each of 30 ragas, of the Indian Art Music Raga Recognition
// Dataset (Music Technology Group, Universitat Pompeu Fabra). Only its pitch tracks and tonics are used.
//   bun scripts/ragas/compmusic.ts path/to/RagaDataset     # once: reads the unpacked features download into data/compmusic
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import type { PitchCurve } from '../../src/audio/types';
import { SA } from './saraga';

export const COMPMUSIC = join(import.meta.dirname, '..', '..', 'data', 'compmusic');
/** The dataset's names, without their accents, and the ids used here. */
const NAMES: Record<string, string> = {
  'Abhogi': 'abhogi', 'Ahira bhairav': 'ahir-bhairav', 'Alahaiya bilaval': 'alhaiya-bilawal', 'Bagesri': 'bageshree', 'Bairagi': 'bairagi', 'Basant': 'basant',
  'Bhairav': 'bhairav', 'Bhup': 'bhupali', 'Bihag': 'bihag', 'Bilasakhani todi': 'bilaskhani-todi', 'Darbari': 'darbari', 'Des': 'des', 'Gaud malhar': 'gaud-malhar',
  'Hamsadhvani': 'hansadhwani', 'Jog': 'jog', 'Kedar': 'kedar', 'Khamaj': 'khamaj', 'Lalit': 'lalit', 'Madhukauns': 'madhukauns', 'Madhuvanti': 'madhuvanti',
  'Malkauns': 'malkauns', 'Marubihag': 'maru-bihag', 'Marva': 'marwa', 'Miyan malhar': 'miyan-malhar', 'Puriya dhanasri': 'puriya-dhanashree', 'Ragesri': 'rageshri',
  'Sri': 'shree', 'Suddh sarang': 'shuddha-sarang', 'Todi': 'miyan-ki-todi', 'Yaman kalyan': 'yaman',
};
/** One singer whom the dataset spells two ways; left alone, a test could hear him in training. */
const SAME_PERFORMER: Record<string, string> = { 'Kumar Gandharv': 'Kumar Gandharva' };
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export interface Concert { file: string; raga: string; artist: string; album: string; hop: number }
export function loadConcerts(): Concert[] {
  const path = join(COMPMUSIC, 'concerts.json');
  if (!existsSync(path)) throw new Error('No concerts to learn from. Run: bun scripts/ragas/compmusic.ts path/to/RagaDataset');
  return JSON.parse(readFileSync(path, 'utf8'));
}
/** `seconds` of a concert from `from`, or all of it. Sa is MIDI 60, as in saraga.ts. */
export function curveOf(c: Concert, from = 0, seconds = Infinity): PitchCurve {
  const b = readFileSync(join(COMPMUSIC, c.file)), cents = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)).subarray(Math.floor(from / c.hop), Math.min(b.length / 2, Math.floor((from + seconds) / c.hop)));
  return { midi: Float32Array.from(cents, (v) => (v === -32768 ? NaN : SA + v / 100)), times: Float32Array.from(cents, (_, i) => i * c.hop) };
}
export const lengthOf = (c: Concert): number => (readFileSync(join(COMPMUSIC, c.file)).length / 2) * c.hop;

// ------------------------------------------------------------------ reading the download
const WORKERS = 5;
interface Source { file: string; pitch: string; tonic: string; raga: string; artist: string; album: string }
function sources(folder: string): Source[] {
  const root = join(folder, 'Hindustani', 'features'), names = JSON.parse(readFileSync(join(folder, 'Hindustani', '_info_', 'ragaId_to_ragaName_mapping.json'), 'utf8')) as Record<string, string>;
  const found = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.pitch')).sort();
  return found.map((f, i) => {
    const [ragaId, artist, album] = f.split('/'), raga = NAMES[plain(names[ragaId])];
    if (!raga) throw new Error(`unknown raga in the dataset: ${names[ragaId]}`);
    return { file: `${String(i).padStart(3, '0')}.i16`, pitch: join(root, f), tonic: join(root, f.replace(/\.pitch$/, '.tonicFine')), raga, artist: SAME_PERFORMER[artist.replaceAll('_', ' ')] ?? artist.replaceAll('_', ' '), album: album.replaceAll('_', ' ') };
  });
}
/** Every fifth frame as whole cents above Sa; -32768 is silence. Returns the time between frames. */
function convert(s: Source): number {
  const tonic = Number(readFileSync(s.tonic, 'utf8').trim().split(/\s+/)[0]), lines = readFileSync(s.pitch, 'latin1').split('\n'), cents: number[] = [];
  for (let i = 0; i < lines.length; i += 5) { const [, hz] = lines[i].split(/\s+/); if (hz) cents.push(Number(hz) > 0 ? Math.max(-32767, Math.min(32767, Math.round(1200 * Math.log2(Number(hz) / tonic)))) : -32768); }
  writeFileSync(join(COMPMUSIC, s.file), Buffer.from(Int16Array.from(cents).buffer));
  return (5 * (Number(lines[1001].split(/\s+/)[0]) - Number(lines[1].split(/\s+/)[0]))) / 1000;
}
if (import.meta.main) {
  const [folder, part] = process.argv.slice(2);
  if (!folder || !existsSync(join(folder, 'Hindustani'))) throw new Error('Give the unpacked RagaDataset folder.');
  mkdirSync(COMPMUSIC, { recursive: true });
  const all = sources(folder);
  if (part !== undefined) for (const [i, s] of all.entries()) { if (i % WORKERS === Number(part)) convert(s); }
  else {
    await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<void>((done, fail) => { spawn(process.execPath, [import.meta.filename, folder, String(i)], { stdio: 'inherit' }).on('exit', (code) => (code === 0 ? done() : fail(new Error(`worker ${i} failed`)))); })));
    const concerts: Concert[] = all.map(({ file, raga, artist, album }) => ({ file, raga, artist, album, hop: 0 })), hop = convert(all[0]);
    writeFileSync(join(COMPMUSIC, 'concerts.json'), JSON.stringify(concerts.map((c) => ({ ...c, hop }))));
    console.log(`${concerts.length} concerts by ${new Set(concerts.map((c) => c.artist)).size} performers in ${new Set(concerts.map((c) => c.raga)).size} ragas, ${(concerts.reduce((a, c) => a + lengthOf({ ...c, hop }), 0) / 3600).toFixed(0)} hours`);
  }
}
