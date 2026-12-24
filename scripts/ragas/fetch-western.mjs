// Fetches the 92 Western songs in western.json, which the Indian-or-Western guess is measured against, into
// data/western/ (gitignored). About 610 MB, read out of the 879 GB archive with HTTP range requests.
//
//   node scripts/ragas/fetch-western.mjs      resumes where it stopped; needs bunzip2 (part of macOS and most Linux)
//
// The songs were picked by rule before any was heard: Creative Commons or public domain, two to six minutes, one per
// artist, a set number per genre in the order of a hash of their ids, with extra places for music that could be taken for
// Indian (drone, ambient, Celtic, choral). Anything tagged Indian, Middle Eastern, Asian or African was left out.
//
// Dataset: FMA, a dataset for music analysis (Defferrard, Benzi, Vandergheynst, Bresson, ISMIR 2017),
// https://github.com/mdeff/fma. Each song keeps its artist's licence, listed in western.json. None is committed or shipped.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';

const ARCHIVE = 'https://os.unil.cloud.switch.ch/fma/fma_full.zip';
const OUT = join(import.meta.dirname, '..', '..', 'data', 'western');
/** Songs fetched at once, and the size of one request: long transfers from this server tend to stall. */
const AT_ONCE = 5, PIECE = 2e6;

async function range(from, to) {
  for (let attempt = 1; ; attempt++) {
    let why;
    try {
      const res = await fetch(ARCHIVE, { headers: { Range: `bytes=${from}-${to}` }, signal: AbortSignal.timeout(30000) });
      const buf = res.status === 206 ? Buffer.from(await res.arrayBuffer()) : null;
      if (buf?.length === to - from + 1) return buf;
      why = buf ? `short read (${buf.length} bytes)` : `HTTP ${res.status}`;
      if (res.status >= 400 && res.status < 500 && res.status !== 429) attempt = 99;
    } catch (e) { why = e.message; }
    if (attempt >= 6) throw new Error(`gave up on bytes ${from}-${to}: ${why}`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
}

async function song(s) {
  const path = join(OUT, `${s.id}.mp3`);
  if (existsSync(path)) return;
  const head = await range(s.offset, s.offset + 29), start = s.offset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
  const pieces = [];
  for (let p = start; p < start + s.packed; p += PIECE) pieces.push(await range(p, Math.min(p + PIECE, start + s.packed) - 1));
  const { error, status, stdout } = spawnSync('bunzip2', ['-c'], { input: Buffer.concat(pieces), maxBuffer: 2 ** 28 });
  if (error) throw error;
  if (status !== 0 || stdout.length !== s.size || crc32(stdout) !== head.readUInt32LE(14)) throw new Error(`${s.file} arrived damaged`);
  writeFileSync(`${path}.part`, stdout); renameSync(`${path}.part`, path);
}

if (spawnSync('bunzip2', ['--help']).error) throw new Error('bunzip2 is needed to unpack the songs');
mkdirSync(OUT, { recursive: true });
const songs = JSON.parse(readFileSync(join(import.meta.dirname, 'western.json'), 'utf8')), queue = [...songs];
let done = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let s; (s = queue.shift());) { await song(s); if (++done % 10 === 0 || done === songs.length) console.log(`${done} of ${songs.length}`); }
}));
