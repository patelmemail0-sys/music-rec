// Fetches the parts of the Saraga Hindustani dataset the raga evaluation needs, straight out of the 4.1 GB zip on
// Zenodo with HTTP range requests, and stores compact tonic-normalised pitch tracks in data/saraga/ (gitignored).
//
//   node scripts/ragas/fetch-saraga.mjs             pitch tracks, tonics and labels (about 185 MB over the wire)
//   node scripts/ragas/fetch-saraga.mjs --audio 12  also the 12 smallest labelled recordings, one per raga
//   node scripts/ragas/fetch-saraga.mjs --zip FILE  read a zip you downloaded yourself instead of Zenodo
//   node scripts/ragas/fetch-saraga.mjs --dir FOLDER  the same, already unpacked (Safari unpacks zips by itself)
//
// Zenodo asks automated clients to wait 10 seconds between requests and restricts networks that do not, so this runs
// one request at a time at that pace and merges neighbouring files into one request. Expect it to take a while; it
// resumes where it stopped. If Zenodo answers 403, stop: open the record in a browser, download the zip, use --zip or --dir.
//
// Dataset: Saraga 1.5, Music Technology Group, Universitat Pompeu Fabra, https://doi.org/10.5281/zenodo.4301737,
// CC BY-NC-SA 4.0. Nothing downloaded here is committed or shipped.
import { existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, inflateRawSync } from 'node:zlib';

const URL_ZIP = 'https://zenodo.org/api/records/4301737/files/saraga1.5_hindustani.zip/content';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'data', 'saraga');
/** Same frame period as the app's melody curve (hop 512 at 22.05 kHz), so both feed the engine alike. */
const HOP = 512 / 22050;
const UNVOICED = -32768;
/** Seconds between requests, from Crawl-delay in https://zenodo.org/robots.txt. */
const CRAWL_DELAY = 10;
/** Files closer together than this in the archive are fetched in one request. */
const MERGE_GAP = 2e6;

const audioArg = process.argv.indexOf('--audio');
const audioCount = audioArg > 0 ? Number(process.argv[audioArg + 1]) : 0;
const zipArg = process.argv.indexOf('--zip');
const localZip = zipArg > 0 ? openSync(process.argv[zipArg + 1], 'r') : null;
const dirArg = process.argv.indexOf('--dir');
const localDir = dirArg > 0 ? resolve(process.argv[dirArg + 1]) : null;
if (!Number.isInteger(audioCount) || audioCount < 0) throw new Error('--audio takes a whole number of recordings');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let lastRequest = 0;
async function range(from, to) {
  if (localZip !== null) {
    const total = fstatSync(localZip).size, buf = Buffer.alloc(Math.min(to, total - 1) - from + 1);
    if (readSync(localZip, buf, 0, buf.length, from) !== buf.length) throw new Error('short read from the local zip');
    return { buf, total };
  }
  for (let attempt = 1; ; attempt++) {
    await sleep(Math.max(0, lastRequest + 1000 * CRAWL_DELAY - Date.now()));
    let why, wait = 0;
    try {
      const res = await fetch(URL_ZIP, { headers: { Range: `bytes=${from}-${to}` } });
      if (res.status === 206) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length === to - from + 1) return { buf, total: Number(res.headers.get('content-range').split('/')[1]) };
        why = `short read (${buf.length} bytes)`;
      } else {
        why = `HTTP ${res.status}`;
        const said = (await res.text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
        if (res.status === 429) wait = 1000 * Number(res.headers.get('retry-after') || 60);
        else if (res.status < 500) throw new Error(`Zenodo refused the request (${why}): ${said}`);
      }
    } catch (e) {
      if (String(e.message).startsWith('Zenodo refused')) throw e;
      why = e.message;
    } finally {
      lastRequest = Date.now();
    }
    if (attempt === 4) throw new Error(`gave up on bytes ${from}-${to} after ${attempt} tries: ${why}`);
    await sleep(wait || 5000 * 2 ** attempt);
  }
}

/** The zip's central directory: every file's name, offset, size and checksum. */
async function listZip() {
  const { total } = await range(0, 0);
  const tailLen = Math.min(total, 65557);
  const tail = (await range(total - tailLen, total - 1)).buf;
  const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (eocd < 0) throw new Error('end-of-central-directory record not found');
  const count = tail.readUInt16LE(eocd + 10), size = tail.readUInt32LE(eocd + 12), offset = tail.readUInt32LE(eocd + 16);
  if (count === 0xffff || offset === 0xffffffff) throw new Error('zip64 archives are not supported');
  const dir = (await range(offset, offset + size - 1)).buf;
  const entries = [];
  for (let p = 0, i = 0; i < count; i++) {
    const nameLen = dir.readUInt16LE(p + 28), extraLen = dir.readUInt16LE(p + 30), commentLen = dir.readUInt16LE(p + 32);
    entries.push({
      name: dir.toString('utf8', p + 46, p + 46 + nameLen),
      method: dir.readUInt16LE(p + 10), crc: dir.readUInt32LE(p + 16),
      csize: dir.readUInt32LE(p + 20), size: dir.readUInt32LE(p + 24), offset: dir.readUInt32LE(p + 42),
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries.filter((e) => !e.name.startsWith('__MACOSX') && !e.name.endsWith('/') && !/(^|\/)\._/.test(e.name));
}

/** The same list from an unpacked copy, with the names the archive uses. */
function listDir() {
  return readdirSync(localDir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => {
    const path = join(e.parentPath, e.name), size = statSync(path).size;
    return { name: [basename(localDir), ...path.slice(localDir.length + 1).split(sep)].join('/'), path, size, csize: size };
  });
}

/** Upper bound on an entry's end: header, name, extra field (never above 512 bytes here) and data. */
const endOf = (e) => e.offset + 30 + Buffer.byteLength(e.name) + 512 + e.csize;

/** Reads several entries, merging neighbours into single requests. Returns a map from entry name to its bytes. */
async function readEntries(list) {
  if (localDir) return new Map(list.map((e) => [e.name, readFileSync(e.path)]));
  const out = new Map(), runs = [];
  for (const e of [...list].sort((x, y) => x.offset - y.offset)) {
    const run = runs[runs.length - 1];
    if (run && e.offset - run.end < MERGE_GAP) { run.items.push(e); run.end = Math.max(run.end, endOf(e)); }
    else runs.push({ start: e.offset, end: endOf(e), items: [e] });
  }
  for (const run of runs) {
    const { buf } = await range(run.start, run.end);
    for (const e of run.items) {
      const h = e.offset - run.start;
      const start = h + 30 + buf.readUInt16LE(h + 26) + buf.readUInt16LE(h + 28);
      const body = buf.subarray(start, start + e.csize);
      const data = e.method === 0 ? body : inflateRawSync(body);
      if (crc32(data) !== e.crc) throw new Error(`checksum mismatch in ${e.name}`);
      out.set(e.name, data);
    }
  }
  return out;
}

/** "time<TAB>hz" lines -> cents above the tonic per frame (median of the voiced values in it), Int16. */
function compactPitch(text, tonicHz) {
  const frames = [];
  let pos = 0, bucket = [], frame = 0;
  const flush = () => {
    if (!bucket.length) { frames.push(UNVOICED); return; }
    bucket.sort((a, b) => a - b);
    frames.push(Math.round(1200 * Math.log2(bucket[bucket.length >> 1] / tonicHz)));
    bucket = [];
  };
  while (pos < text.length) {
    let nl = text.indexOf(10, pos); if (nl < 0) nl = text.length;
    const line = text.latin1Slice(pos, nl); pos = nl + 1;
    const cut = line.search(/[\s,]/);
    if (cut < 0) continue;
    const t = Number(line.slice(0, cut)), hz = Number(line.slice(cut + 1));
    if (Number.isNaN(t) || Number.isNaN(hz)) continue;
    while (t >= (frame + 1) * HOP) { flush(); frame++; }
    if (hz > 0) bucket.push(hz);
  }
  flush();
  return Int16Array.from(frames);
}

const slugify = (s) => s.normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

mkdirSync(join(OUT, 'pitch'), { recursive: true });
mkdirSync(join(OUT, 'audio'), { recursive: true });
const entries = localDir ? listDir() : await listZip();
const byName = new Map(entries.map((e) => [e.name, e]));
const stems = entries.filter((e) => e.name.endsWith('.pitch.txt')).map((e) => e.name.slice(0, -'.pitch.txt'.length)).sort();
console.log(`${stems.length} tracks in the archive`);

const manifestPath = join(OUT, 'manifest.json');
const manifest = new Map(existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).map((t) => [t.stem, t]) : []);
let done = 0;
for (const stem of stems) {
  const parts = stem.split('/');
  const slug = slugify(parts.slice(1).join(' ')).slice(0, 120);
  const file = join('pitch', `${slug}.i16`);
  if (!(manifest.has(stem) && existsSync(join(OUT, file)))) {
    const names = ['json', 'ctonic.txt', 'pitch.txt'].map((x) => `${stem}.${x}`);
    const got = await readEntries(names.map((n) => byName.get(n)));
    const meta = JSON.parse(got.get(names[0]).toString('utf8'));
    const tonicHz = Number(got.get(names[1]).toString('utf8').trim().split(/\s+/)[0]);
    if (!(tonicHz > 50 && tonicHz < 600)) throw new Error(`implausible tonic ${tonicHz} Hz for ${stem}`);
    const cents = compactPitch(got.get(names[2]), tonicHz);
    writeFileSync(join(OUT, file), Buffer.from(cents.buffer));
    manifest.set(stem, {
      stem, slug, file, hop: HOP, tonicHz, frames: cents.length,
      album: parts[1], title: meta.title,
      raags: (meta.raags ?? []).map((r) => r.common_name ?? r.name),
      forms: (meta.forms ?? []).map((f) => f.common_name ?? f.name),
      artists: (meta.album_artists ?? []).map((a) => a.name),
    });
    writeFileSync(manifestPath, JSON.stringify([...manifest.values()], null, 1));
  }
  if (++done % 12 === 0 || done === stems.length) console.log(`pitch ${done}/${stems.length}`);
}
const tracks = stems.map((s) => manifest.get(s));
writeFileSync(manifestPath, JSON.stringify(tracks, null, 1));

if (audioCount) {
  // Smallest first, one recording per raga and at most two per artist, so a dozen files cover a dozen ragas.
  const perArtist = new Map(), ragas = new Set(), picks = [];
  const mp3 = (t) => byName.get(`${t.stem}.mp3.mp3`) ?? byName.get(`${t.stem}.mp3`);
  for (const t of tracks.filter((x) => x.raags.length === 1 && mp3(x)).sort((a, b) => mp3(a).csize - mp3(b).csize)) {
    const artist = t.artists[0] ?? t.album;
    if (mp3(t).csize < 6e6 || ragas.has(t.raags[0]) || (perArtist.get(artist) ?? 0) >= 2) continue;
    ragas.add(t.raags[0]); perArtist.set(artist, (perArtist.get(artist) ?? 0) + 1); picks.push(t);
    if (picks.length === audioCount) break;
  }
  console.log(`audio: ${picks.length} files, ${Math.round(picks.reduce((a, t) => a + mp3(t).csize, 0) / 1e6)} MB`);
  for (const t of picks) {
    const path = join(OUT, 'audio', `${t.slug}.mp3`);
    if (existsSync(path)) continue;
    writeFileSync(`${path}.part`, (await readEntries([mp3(t)])).get(mp3(t).name));
    renameSync(`${path}.part`, path);
    console.log(`  ${t.raags[0]}: ${t.slug}.mp3`);
  }
  for (const t of tracks) { const a = join('audio', `${t.slug}.mp3`); if (existsSync(join(OUT, a))) t.audio = a; }
  writeFileSync(manifestPath, JSON.stringify(tracks, null, 1));
}
console.log('done');
