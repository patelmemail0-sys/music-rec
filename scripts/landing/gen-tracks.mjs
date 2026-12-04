// Synthesizes short renderings of public-domain tunes and raga/maqam phrases as 16-bit WAV files,
// so the landing page's analysis data comes from the app's own analyzer run on real music.
//   node scripts/landing/gen-tracks.mjs            -> landing/tracks/*.wav + landing/tracks/index.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'landing', 'tracks');
mkdirSync(OUT, { recursive: true });
const SR = 44100;
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function noteMidi(name) {
  const m = /^([A-G])([#b]*)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  let pc = PC[m[1]];
  for (const a of m[2]) pc += a === '#' ? 1 : -1;
  return 12 * (Number(m[3]) + 1) + pc;
}
function tone(freq, secs, amp = 0.3, harm = [1, 0.5, 0.3, 0.2, 0.1], vib = 0, attack = 0.012, release = 0.05) {
  const n = Math.floor(secs * SR); const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; let v = 0;
    const f = freq * (1 + vib * Math.sin(2 * Math.PI * 5.5 * t));
    phase += (2 * Math.PI * f) / SR;
    for (let h = 0; h < harm.length; h++) v += harm[h] * Math.sin(phase * (h + 1));
    const env = Math.min(1, i / (attack * SR), (n - i) / (release * SR));
    out[i] = amp * v * env;
  }
  return out;
}
function glide(f0, f1, secs, amp = 0.3, harm = [1, 0.6, 0.3, 0.15]) {
  const n = Math.floor(secs * SR); const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n; const f = f0 * Math.pow(f1 / f0, Math.min(1, t * 1.6));
    phase += (2 * Math.PI * f) / SR;
    let v = 0; for (let h = 0; h < harm.length; h++) v += harm[h] * Math.sin(phase * (h + 1));
    const env = Math.min(1, i / (0.01 * SR), (n - i) / (0.05 * SR));
    out[i] = amp * v * env;
  }
  return out;
}
const silence = (secs) => new Float32Array(Math.floor(secs * SR));
function click(secs, amp = 0.18, len = 600) { const n = Math.floor(secs * SR); const o = new Float32Array(n); for (let i = 0; i < Math.min(len, n); i++) o[i] = amp * (Math.random() * 2 - 1) * (1 - i / len); return o; }
const mix = (...p) => { const n = Math.max(...p.map((x) => x.length)); const o = new Float32Array(n); for (const x of p) for (let i = 0; i < x.length; i++) o[i] += x[i]; return o; };
const concat = (...p) => { const n = p.reduce((a, x) => a + x.length, 0); const o = new Float32Array(n); let k = 0; for (const x of p) { o.set(x, k); k += x.length; } return o; };
function wav(samples, path) {
  let peak = 0; for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const g = peak > 0.9 ? 0.9 / peak : 1;
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + samples.length * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * g * 32767))), 44 + i * 2);
  writeFileSync(path, buf);
}

/** "F#4:1 G4:0.5 r:1 | ..." -> [{midi|null, beats}] (bars are only for readability) */
function parseMelody(s) {
  return s.replace(/\|/g, ' ').trim().split(/\s+/).map((tok) => {
    const [n, d] = tok.split(':');
    return { midi: n === 'r' ? null : noteMidi(n), beats: Number(d ?? 1) };
  });
}
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], sus4: [0, 5, 7] };
/** "D:4 | A7:2 D:2" -> [{root pc, intervals, beats}] */
function parseChords(s) {
  return s.replace(/\|/g, ' ').trim().split(/\s+/).map((tok) => {
    const [c, d] = tok.split(':');
    const m = /^([A-G][#b]?)(.*)$/.exec(c);
    const root = noteMidi(m[1] + '3');
    return { root, intervals: QUAL[m[2]], beats: Number(d ?? 4) };
  });
}
/** A song: melody over block chords, a bass note per chord and a soft click on every beat. */
function song({ bpm, melody, chords, melodyAmp = 0.3, bars4 = true }) {
  const beat = 60 / bpm;
  const mel = concat(...parseMelody(melody).map((n) => (n.midi === null ? silence(n.beats * beat) : tone(midiHz(n.midi), n.beats * beat, melodyAmp, [1, 0.5, 0.25, 0.12, 0.06], 0.003))));
  const chd = concat(...parseChords(chords).map((c) => mix(...c.intervals.map((iv) => tone(midiHz(c.root + iv), c.beats * beat, 0.09, [1, 0.4, 0.2], 0, 0.02, 0.08)))));
  const bass = concat(...parseChords(chords).map((c) => tone(midiHz(c.root - 12), c.beats * beat, 0.2, [1, 0.3], 0, 0.01, 0.1)));
  const beats = Math.ceil(mel.length / SR / beat);
  const clicks = concat(...Array.from({ length: beats }, (_, i) => click(beat, bars4 && i % 4 === 0 ? 0.2 : 0.11)));
  void bars4;
  return mix(mel, chd, bass, clicks);
}
/** A phrase over a drone (Sa and Pa), degrees in cents above the tonic, with slow ornaments. */
function phrase({ tonic, cents, secsEach = 0.7, holdEvery = 6, drone = true, glides = [] }) {
  const f = (c) => midiHz(noteMidi(tonic)) * Math.pow(2, c / 1200);
  const segs = cents.map((c, i) => {
    const long = i % holdEvery === holdEvery - 1;
    if (glides.includes(i) && i + 1 < cents.length) return glide(f(c), f(cents[i + 1]), secsEach * 1.2, 0.3);
    return tone(f(c), long ? secsEach * 2.2 : secsEach, 0.3, [1, 0.6, 0.3, 0.15], long ? 0.004 : 0.002, 0.02, 0.08);
  });
  const mel = concat(...segs);
  if (!drone) return mel;
  const secs = mel.length / SR;
  const sa = tone(f(-1200), secs, 0.1, [1, 0.6, 0.4, 0.3, 0.2, 0.15], 0, 0.5, 0.5);
  const pa = tone(f(-500), secs, 0.07, [1, 0.5, 0.3], 0, 0.5, 0.5);
  return mix(mel, sa, pa);
}

const TRACKS = [
  { slug: 'ode-to-joy', title: 'Ode to Joy', by: 'Beethoven', kind: 'song', bpm: 100,
    melody: 'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | F#4:1.5 E4:0.5 E4:2 | F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4:1.5 D4:0.5 D4:2',
    chords: 'D:4 | A:4 | D:4 | A:2 A7:2 | D:4 | A:4 | G:2 D:2 | A7:2 D:2' },
  { slug: 'canon-in-d', title: 'Canon in D', by: 'Pachelbel', kind: 'song', bpm: 66,
    melody: 'F#5:2 E5:2 | D5:2 C#5:2 | B4:2 A4:2 | B4:2 C#5:2 | D5:2 C#5:2 | B4:2 A4:2 | G4:2 F#4:2 | G4:2 E4:2 | D4:2 F#4:2 | A4:2 G4:2 | F#4:2 D4:2 | F#4:2 E4:2',
    chords: 'D:2 A:2 | Bm:2 F#m:2 | G:2 D:2 | G:2 A:2 | D:2 A:2 | Bm:2 F#m:2 | G:2 D:2 | G:2 A:2 | D:2 A:2 | Bm:2 F#m:2 | G:2 D:2 | G:2 A:2' },
  { slug: 'greensleeves', title: 'Greensleeves', by: 'traditional', kind: 'song', bpm: 150,
    melody: 'r:1 r:1 E4:1 | G4:2 A4:1 B4:1.5 C5:0.5 B4:1 | A4:2 F#4:1 D4:1.5 E4:0.5 F#4:1 | G4:2 E4:1 E4:1.5 D#4:0.5 E4:1 | F#4:2 D#4:1 B3:2 E4:1 | G4:2 A4:1 B4:1.5 C5:0.5 B4:1 | A4:2 F#4:1 D4:1.5 E4:0.5 F#4:1 | G4:1.5 F#4:0.5 E4:1 D#4:1.5 C#4:0.5 D#4:1 | E4:3 E4:3',
    chords: 'Em:3 | Em:3 | D:3 | Em:3 | B:3 | Em:3 | D:3 | Em:3 B:3 | Em:6', bars4: false },
  { slug: 'god-rest-ye', title: 'God Rest Ye Merry, Gentlemen', by: 'traditional', kind: 'song', bpm: 112,
    melody: 'E4 E4 B4 B4 | A4 G4 F#4 E4 | D4 E4 F#4 G4 | A4:2 B4:2 | E4 E4 B4 B4 | A4 G4 F#4 E4 | D4 E4 F#4 G4 | A4:2 B4:2 | G4 A4 B4 C5 | B4 A4 G4 F#4 | E4 D4 E4 F#4 | G4:2 A4:2 | B4:2 G4 A4 | B4 C5 B4 A4 | G4 F#4 E4 D4 | E4:4',
    chords: 'Em:4 | C:2 D:2 | Em:2 C:2 | D:2 B:2 | Em:4 | C:2 D:2 | Em:2 C:2 | D:2 B:2 | G:2 D:2 | G:2 D:2 | Em:2 D:2 | Em:2 D:2 | Em:2 G:2 | D:2 Em:2 | C:2 D:2 | Em:4' },
  { slug: 'auld-lang-syne', title: 'Auld Lang Syne', by: 'traditional', kind: 'song', bpm: 96,
    melody: 'r:3 C4:1 | F4:1.5 F4:0.5 F4:1 A4:1 | G4:1.5 F4:0.5 G4:1 A4:1 | F4:1.5 F4:0.5 A4:1 C5:1 | D5:3 D5:1 | C5:1.5 A4:0.5 A4:1 F4:1 | G4:1.5 F4:0.5 G4:1 A4:1 | F4:1.5 D4:0.5 D4:1 C4:1 | F4:3 r:1',
    chords: 'F:4 | F:4 | C:4 | F:2 Bb:2 | F:2 Bb:2 | F:4 | C:4 | Dm:2 C:2 | F:4' },
  { slug: 'jingle-bells', title: 'Jingle Bells', by: 'Pierpont', kind: 'song', bpm: 120,
    melody: 'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:0.5 | E4:4 | F4 F4 F4:1.5 F4:0.5 | F4 E4 E4 E4:0.5 E4:0.5 | E4 D4 D4 E4 | D4:2 G4:2',
    chords: 'C:4 | C:4 | C:4 | C:4 | F:4 | C:4 | G7:4 | G7:2 C:2' },
  { slug: 'sakura', title: 'Sakura Sakura', by: 'traditional', kind: 'song', bpm: 80,
    melody: 'A4 A4 B4:2 | A4 A4 B4:2 | A4 B4 C5 B4 | A4:1 B4:0.5 A4:0.5 F4:2 | E4 C4 E4 F4 | E4 E4:0.5 C4:0.5 B3:2 | A4 B4 C5 B4 | A4:1 B4:0.5 A4:0.5 F4:2 | E4 C4 E4 F4 | E4 E4:0.5 C4:0.5 B3:2 | A4 A4 B4:2 | A4 A4 B4:2',
    chords: 'Am:4 | Am:4 | Am:4 | F:4 | Am:4 | Am:4 | Am:4 | F:4 | Am:4 | Am:4 | Am:4 | Am:4' },
  { slug: 'bhupali', title: 'Raga Bhupali, alap', by: 'phrase on D', kind: 'phrase', tonic: 'D4', holdEvery: 5, glides: [7, 15],
    cents: [0, 200, 400, 700, 900, 700, 400, 200, 0, -300, 0, 200, 400, 200, 0, 700, 900, 1200, 900, 700, 400, 200, 0, 0] },
  { slug: 'yaman', title: 'Raga Yaman, alap', by: 'phrase on C', kind: 'phrase', tonic: 'C4', holdEvery: 6, glides: [3, 11],
    cents: [-100, 200, 400, 200, 400, 600, 700, 600, 400, 200, -100, 200, 0, 400, 600, 900, 1100, 1200, 1100, 900, 700, 600, 400, 200, 0] },
  { slug: 'rast', title: 'Maqam Rast, taqsim', by: 'phrase on C', kind: 'phrase', tonic: 'C4', holdEvery: 7, glides: [9],
    cents: [0, 200, 350, 500, 700, 900, 1050, 1200, 1050, 900, 700, 500, 350, 200, 0, 350, 500, 700, 350, 200, 0] },
  { slug: 'hijaz', title: 'Maqam Hijaz, taqsim', by: 'phrase on D', kind: 'phrase', tonic: 'D4', holdEvery: 6, glides: [4, 12],
    cents: [0, 100, 400, 500, 700, 800, 1000, 800, 700, 500, 400, 100, 0, 400, 500, 700, 500, 400, 100, 0, -200, 0] },
];

const index = [];
for (const t of TRACKS) {
  const samples = t.kind === 'song' ? song(t) : phrase({ tonic: t.tonic, cents: t.cents, holdEvery: t.holdEvery, glides: t.glides });
  const file = `${t.slug}.wav`;
  wav(samples, join(OUT, file));
  index.push({ slug: t.slug, title: t.title, by: t.by, file, seconds: +(samples.length / SR).toFixed(2), bpm: t.bpm ?? null });
  console.log(`${file}  ${(samples.length / SR).toFixed(1)} s`);
}
writeFileSync(join(OUT, 'index.json'), JSON.stringify(index, null, 1));
