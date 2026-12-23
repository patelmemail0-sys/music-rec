// Runs the app's own analyzer over landing/tracks/*.wav and writes compact JSON the landing page
// bakes into its fragments. Every number on the page comes from here.
//   bun scripts/landing/analyze.ts
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { analyze } from '../../src/audio/analyze';
import { ANALYSIS_RATE } from '../../src/audio/decode';
import { biquad } from '../../src/audio/filters';
import { fitScales, bestPerTradition, scalePitchClasses } from '../../src/theory/scaleFit';
import { melakarta, melakartaForSemitones, TRADITION_LABEL, type Tradition } from '../../src/theory/scales';
import { labelNote, labelPitchClass, NOTATION_SYSTEMS, type NotationContext, type NotationSystem } from '../../src/theory/notation';
import { chordName, romanNumeral, chordFunction, NO_CHORD_ROOT } from '../../src/theory/chords';
import { transposeKey } from '../../src/theory/transpose';
import { mod, keyPrefersFlats, midiToName, formatCents } from '../../src/theory/pitch';
import { harmonicSeries, tonicFundamental } from '../../src/audio/harmonics';
import { traditionScores } from '../../src/audio/features';
import { buildMeasures, trimEmptyMeasures } from '../../src/notation/quantize';

const ROOT = join(import.meta.dir, '..', '..');
const TRACKS = join(ROOT, 'landing', 'tracks');
const OUT = join(ROOT, 'landing', 'data');
mkdirSync(OUT, { recursive: true });

function readWav(path: string): { samples: Float32Array; sampleRate: number } {
  const b = readFileSync(path);
  if (b.toString('ascii', 0, 4) !== 'RIFF') throw new Error(`not a wav: ${path}`);
  let off = 12; let sampleRate = 44100; let channels = 1; let bits = 16; let data: Buffer | null = null;
  while (off + 8 <= b.length) {
    const id = b.toString('ascii', off, off + 4); const size = b.readUInt32LE(off + 4);
    if (id === 'fmt ') { channels = b.readUInt16LE(off + 10); sampleRate = b.readUInt32LE(off + 12); bits = b.readUInt16LE(off + 22); }
    if (id === 'data') { data = b.subarray(off + 8, off + 8 + size); break; }
    off += 8 + size + (size & 1);
  }
  if (!data || bits !== 16) throw new Error(`unsupported wav: ${path}`);
  const frames = data.length / 2 / channels; const samples = new Float32Array(frames);
  for (let i = 0; i < frames; i++) { let s = 0; for (let c = 0; c < channels; c++) s += data.readInt16LE((i * channels + c) * 2); samples[i] = s / channels / 32768; }
  return { samples, sampleRate };
}

/**
 * Bring a rendering to the app's analysis rate, as decodeToMono does in the browser before analyze(), so the page's
 * baked figures and the window agree for the same audio (analyze() frames by sample count, so the rate matters).
 */
function resampleTo(samples: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return samples;
  let x = samples;
  if (from > to) { x = biquad(x, from, 'lowpass', to * 0.45); x = biquad(x, from, 'lowpass', to * 0.45); }
  const n = Math.round((samples.length * to) / from);
  const out = new Float32Array(n);
  const ratio = from / to;
  for (let i = 0; i < n; i++) {
    const pos = i * ratio; const j = Math.floor(pos); const t = pos - j;
    const a = x[j] ?? 0; const b = x[j + 1] ?? a;
    out[i] = a + (b - a) * t;
  }
  return out;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const r2 = (n: number) => Math.round(n * 100) / 100;
const index = JSON.parse(readFileSync(join(TRACKS, 'index.json'), 'utf8')) as Array<{ slug: string; title: string; by: string; file: string }>;
const summary: unknown[] = [];

for (const t of index) {
  const wav = readWav(join(TRACKS, t.file));
  const sampleRate = ANALYSIS_RATE;
  const samples = resampleTo(wav.samples, wav.sampleRate, sampleRate);
  const res = analyze(samples, sampleRate);
  const key = res.keys[0];
  const matches = fitScales(res.chroma24).filter((m) => m.tonicPc === key.tonicPc);
  const per = bestPerTradition(matches, 3);
  const best = matches[0];
  const scalePcs = best ? scalePitchClasses(best.scale, best.tonicPc) : [];
  const mela = best?.scale.melakarta ? melakarta(best.scale.melakarta)
    : per.carnatic[0]?.scale.melakarta ? melakarta(per.carnatic[0].scale.melakarta)
    : melakartaForSemitones(new Set(scalePcs.map((p) => mod(p - key.tonicPc, 12))));
  // Middle octave = tonic octave holding the most melody time (as App.tsx).
  const weights = new Map<number, number>();
  for (const n of res.melody) { const ref = key.tonicPc + 12 * Math.floor((n.midi - key.tonicPc) / 12); weights.set(ref, (weights.get(ref) ?? 0) + (n.end - n.start)); }
  const tonicMidiRef = res.melody.length ? [...weights.entries()].sort((a, b) => b[1] - a[1])[0][0] : key.tonicPc + 60;
  const ctxFor = (system: NotationSystem, semis = 0): NotationContext => {
    const k = transposeKey(key, semis);
    return { system, tonicPc: k.tonicPc, tonicMidiRef: tonicMidiRef + semis, preferFlats: keyPrefersFlats(k.tonicPc, key.mode), melakarta: mela };
  };
  const systems = NOTATION_SYSTEMS.map((s) => s.id);
  const pent = per['east-asian'][0]?.coverage ?? 0;
  const pentWestern = per.western[0]?.scale.degrees.length === 5 ? 1 : 0;
  const scores = traditionScores(res.features, Math.max(0, pent - 0.15) * (0.6 + 0.4 * pentWestern));
  const f0 = tonicFundamental(res.spectrum, key.tonicPc, res.spectralPeaks);
  const partials = harmonicSeries(res.spectrum, f0, 16, key.mode);
  const measures = trimEmptyMeasures(buildMeasures(res.melody, res.chords, res.tempo, res.duration));
  const chordMeasures = trimEmptyMeasures(buildMeasures([], res.chords, res.tempo, res.duration));

  const out = {
    slug: t.slug, title: t.title, by: t.by,
    duration: r2(res.duration), rmsDb: r2(res.rmsDb),
    tuning: { offsetCents: r2(res.tuningOffsetCents), a4Hz: r2(res.a4Hz) },
    tempo: { bpm: Math.round(res.tempo.bpm), confidence: r3(res.tempo.confidence), beats: res.tempo.beats.length },
    keys: res.keys.slice(0, 4).map((k) => ({ name: k.name, tonicPc: k.tonicPc, mode: k.mode, correlation: r3(k.correlation), confidence: r3(k.confidence), preferFlats: k.preferFlats })),
    chroma12: res.chroma12.map(r3),
    chroma24: res.chroma24.map(r3),
    chords: res.chords.filter((c) => c.rootPc !== NO_CHORD_ROOT).map((c) => ({
      start: r2(c.start), end: r2(c.end), name: chordName(c, key.preferFlats), roman: romanNumeral(c, key.tonicPc, key.mode), fn: chordFunction(c, key.tonicPc, key.mode), quality: c.quality, confidence: r3(c.confidence),
    })),
    melody: res.melody.map((n) => ({ start: r2(n.start), end: r2(n.end), midi: n.midi, cents: Math.round(n.cents), name: midiToName(n.midi, key.preferFlats), labels: Object.fromEntries(systems.map((s) => [s, labelNote(n.midi, n.cents, ctxFor(s)).text])) })),
    bass: res.bass.map((n) => ({ start: r2(n.start), end: r2(n.end), midi: n.midi, name: midiToName(n.midi, key.preferFlats) })),
    melodyCurve: { times: Array.from(res.melodyCurve.times).filter((_, i) => i % 4 === 0).map(r2), midi: Array.from(res.melodyCurve.midi).filter((_, i) => i % 4 === 0).map((v) => (Number.isNaN(v) ? null : r2(v))) },
    scales: Object.fromEntries((Object.keys(per) as Tradition[]).map((tr) => [tr, {
      label: TRADITION_LABEL[tr],
      matches: per[tr].map((m) => ({ id: m.scale.id, name: m.scale.name, aliases: m.scale.aliases ?? [], melakarta: m.scale.melakarta ?? null, degrees: m.scale.degrees, score: r3(m.score), coverage: r3(m.coverage),
        degreeLabels: Object.fromEntries(systems.map((s) => [s, m.scale.degrees.map((c) => labelNote(key.tonicPc + 60 + Math.round(c / 100), c - 100 * Math.round(c / 100), { ...ctxFor(s), melakarta: m.scale.melakarta ? melakarta(m.scale.melakarta) : mela, tonicMidiRef: key.tonicPc + 60 }).text)])) })),
    }])),
    best: best ? { id: best.scale.id, name: best.scale.name, tradition: best.scale.tradition, coverage: r3(best.coverage) } : null,
    melakarta: mela ? { number: mela.number, name: mela.name, chakra: mela.chakra } : null,
    traditionScores: Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, r3(v as number)])),
    features: Object.fromEntries(Object.entries(res.features).map(([k, v]) => [k, r3(v)])),
    harmonics: { f0: r2(f0), f0Name: midiToName(Math.round(69 + 12 * Math.log2(f0 / 440)), key.preferFlats), partials: partials.map((p) => ({ n: p.n, freq: r2(p.freq), name: p.name, interval: p.interval, centsOff: Math.round(p.centsOff), justDeviation: Math.round(p.justDeviation), energy: r3((p as unknown as { energy: number }).energy) })) },
    spectralPeaks: res.spectralPeaks.slice(0, 10).map((p) => ({ freq: r2(p.freq), name: p.name, cents: formatCents(p.centsOff), energy: r3(p.energy) })),
    pitchClassLabels: Object.fromEntries(systems.map((s) => [s, scalePcs.map((pc) => labelPitchClass(pc, ctxFor(s)))])),
    transpositions: [-5, -3, -2, 0, 2, 3, 5, 7].map((semis) => { const k = transposeKey(key, semis); return { semis, name: k.name, tonicPc: k.tonicPc, firstNotes: res.melody.slice(0, 8).map((n) => midiToName(n.midi + semis, k.preferFlats)) }; }),
    measures: measures.slice(0, 8).map((m) => ({ index: m.index, start: r2(m.startTime), end: r2(m.endTime), chords: m.chords.map((c) => ({ tick: c.tick, name: chordName(c.seg, key.preferFlats), roman: romanNumeral(c.seg, key.tonicPc, key.mode) })), notes: m.notes.map((n) => ({ tick: n.tick, ticks: n.ticks, midi: n.midi, tiePrev: n.tiePrev, tieNext: n.tieNext, labels: n.midi === null ? null : Object.fromEntries(systems.map((s) => [s, labelNote(n.midi!, n.cents, ctxFor(s)).text])) })) })),
    chordMeasures: chordMeasures.length,
    waveform: Array.from(res.waveform).filter((_, i) => i % 5 === 0).map(r3),
  };
  writeFileSync(join(OUT, `${t.slug}.json`), JSON.stringify(out));
  summary.push({ slug: t.slug, title: t.title, key: key.name, conf: r2(key.confidence), bpm: out.tempo.bpm, best: best?.scale.name, cov: best ? r2(best.coverage) : null, h: per.hindustani[0]?.scale.name, c: per.carnatic[0]?.scale.name, a: per.arabic[0]?.scale.name, chords: out.chords.length, qt: r2(res.features.quarterToneIndex), drone: r2(res.features.droneIndex) });
  console.log(JSON.stringify(summary[summary.length - 1]));
}
writeFileSync(join(OUT, 'index.json'), JSON.stringify(summary, null, 1));
