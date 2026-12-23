// Runs the app's own analyzer over the landing's tracks and writes compact JSON the landing page
// bakes into its fragments. Every number on the page comes from here.
//   bun scripts/landing/analyze.ts
// Each track is decoded with ffmpeg to mono at the app's analysis rate (22050 Hz), the same
// downmix and resampling the browser does before analysing, so the page and the window agree.
// A track shipped as public/tunes/<slug>.mp3 (the one the page plays) is read from that file.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ANALYSIS_RATE } from '../../src/audio/decode';
import { analyze } from '../../src/audio/analyze';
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

/** Decode any audio file to mono float samples at the app's analysis rate, through ffmpeg. */
function decode(path: string): { samples: Float32Array; sampleRate: number } {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-f', 'f32le', '-acodec', 'pcm_f32le', '-ar', String(ANALYSIS_RATE), '-ac', '1', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0 || !r.stdout?.length) throw new Error(`ffmpeg could not decode ${path}: ${r.stderr?.toString()}`);
  const b = r.stdout; const n = Math.floor(b.length / 4); const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) samples[i] = b.readFloatLE(i * 4);
  return { samples, sampleRate: ANALYSIS_RATE };
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const r2 = (n: number) => Math.round(n * 100) / 100;
const index = JSON.parse(readFileSync(join(TRACKS, 'index.json'), 'utf8')) as Array<{ slug: string; title: string; by: string; file: string }>;
const summary: unknown[] = [];

for (const t of index) {
  const shipped = join(ROOT, 'public', 'tunes', `${t.slug}.mp3`);
  const sourcePath = existsSync(shipped) ? shipped : join(TRACKS, t.file);
  const { samples, sampleRate } = decode(sourcePath);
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
