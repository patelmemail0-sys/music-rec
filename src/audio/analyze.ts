/** Full offline analysis pipeline. Pure: runs in a worker or in Node tests. */
import { SpectrumAnalyzer } from './fft';
import { biquad, rms, dbfs, waveformPeaks } from './filters';
import { PeakCollector, pickPeaks, estimateTuning, buildChroma, smoothChromagram } from './chroma';
import { trackPitch } from './pitch';
import { extractMelody } from './melody';
import { findDrone, removeDrone } from './drone';
import { segmentNotes, glideIndex } from './notes';
import { estimateTempo } from './tempo';
import { topSpectralPeaks } from './harmonics';
import { estimateKeys } from '../theory/key';
import { matchChord, NO_CHORD_ROOT, type ChordSegment } from '../theory/chords';
import { mod } from '../theory/pitch';
import type { AnalysisResult } from './types';

export interface AnalyzeOptions {
  onProgress?: (progress: number, stage: string) => void;
}

const FRAME = 4096;
const HOP = 512;

function shiftTimes(times: Float32Array, delta: number): void {
  for (let i = 0; i < times.length; i++) times[i] = Math.max(0, times[i] + delta);
}

export function analyze(samples: Float32Array, sampleRate: number, opts: AnalyzeOptions = {}): AnalysisResult {
  const report = (p: number, s: string) => opts.onProgress?.(Math.min(1, Math.max(0, p)), s);
  const duration = samples.length / sampleRate;
  const globalRms = rms(samples, 0, samples.length);
  const rmsDb = dbfs(globalRms);

  // ---------------------------------------------------------------- Spectral pass
  report(0.02, 'Computing spectrogram');
  const analyzer = new SpectrumAnalyzer(FRAME);
  const frames = Math.max(1, Math.floor((samples.length - FRAME) / HOP) + 1);
  const mag = new Float32Array(analyzer.bins);
  const prevLog = new Float32Array(analyzer.bins);
  const curLog = new Float32Array(analyzer.bins);
  const avgLog = new Float32Array(analyzer.bins);
  const flux = new Float32Array(frames);
  const peaks = new PeakCollector(frames, frames * 24);
  const binHz = sampleRate / FRAME;
  const absThreshold = Math.max(1e-4, globalRms * FRAME * 0.002);
  const fluxBinMax = Math.min(analyzer.bins - 1, Math.ceil(8000 / binHz));
  let energyFrames = 0;

  for (let f = 0; f < frames; f++) {
    const off = f * HOP;
    analyzer.magnitude(samples, off, mag);
    // Log spectrum for flux + average.
    let fl = 0;
    for (let k = 0; k < analyzer.bins; k++) {
      const l = Math.log1p(mag[k] * 4);
      curLog[k] = l;
      if (k <= fluxBinMax) { const d = l - prevLog[k]; if (d > 0) fl += d; }
    }
    flux[f] = f === 0 ? 0 : fl;
    const frameRms = rms(samples, off, FRAME);
    if (frameRms > globalRms * 0.1) {
      for (let k = 0; k < analyzer.bins; k++) avgLog[k] += curLog[k];
      energyFrames++;
    }
    prevLog.set(curLog);
    pickPeaks(mag, peaks, { sampleRate, frameSize: FRAME, fmin: 55, fmax: 4200, relThreshold: 0.04, absThreshold, maxPeaks: 40 });
    peaks.endFrame();
    if ((f & 127) === 0) report(0.02 + 0.4 * (f / frames), 'Computing spectrogram');
  }
  if (energyFrames > 0) for (let k = 0; k < avgLog.length; k++) avgLog[k] /= energyFrames;
  const peakStore = peaks.finish();

  // ---------------------------------------------------------------- Chroma & key
  report(0.44, 'Estimating tuning and chroma');
  const tuningOffsetCents = estimateTuning(peakStore);
  const a4Hz = 440 * Math.pow(2, tuningOffsetCents / 1200);
  const chroma = buildChroma(peakStore, frames, tuningOffsetCents);
  const keys = estimateKeys(chroma.chroma12);
  const tonicPc = keys[0].tonicPc;

  // ---------------------------------------------------------------- Chords
  report(0.48, 'Detecting chords');
  const fps = sampleRate / HOP;
  const smooth = smoothChromagram(chroma.chromagram, frames, Math.round(fps * 0.4) | 1);
  const chords: ChordSegment[] = [];
  const frameChroma = new Float32Array(12);
  let simSum = 0, simCount = 0;
  const minSegFrames = Math.round(fps * 0.3);
  let cur: ChordSegment | null = null;
  let curScores: number[] = [];
  const closeSeg = (endT: number) => {
    if (!cur) return;
    cur.end = endT;
    cur.confidence = curScores.reduce((a, b) => a + b, 0) / Math.max(1, curScores.length);
    chords.push(cur);
    cur = null; curScores = [];
  };
  for (let f = 0; f < frames; f++) {
    for (let k = 0; k < 12; k++) frameChroma[k] = smooth[f * 12 + k];
    let total = 0;
    for (let k = 0; k < 12; k++) total += frameChroma[k];
    const t = (f * HOP + FRAME / 2) / sampleRate;
    const { chord, score } = total < 1e-6 ? { chord: { rootPc: NO_CHORD_ROOT, quality: 'maj' as const }, score: 0 } : matchChord(frameChroma);
    if (chord.rootPc !== NO_CHORD_ROOT) { simSum += score; simCount++; }
    if (!cur || cur.rootPc !== chord.rootPc || cur.quality !== chord.quality) {
      closeSeg(t);
      cur = { rootPc: chord.rootPc, quality: chord.quality, start: t, end: t, confidence: 0 };
    }
    curScores.push(score);
  }
  closeSeg(duration);
  // Merge too-short segments into their longer neighbour.
  const merged: ChordSegment[] = [];
  for (const seg of chords) {
    const prev = merged[merged.length - 1];
    const short = (seg.end - seg.start) * fps < minSegFrames;
    if (short && prev) { prev.end = seg.end; continue; }
    if (prev && prev.rootPc === seg.rootPc && prev.quality === seg.quality) { prev.end = seg.end; prev.confidence = (prev.confidence + seg.confidence) / 2; continue; }
    merged.push({ ...seg });
  }
  const triadicity = simCount ? simSum / simCount : 0;
  const chordChanges = merged.filter((c) => c.rootPc !== NO_CHORD_ROOT).length;
  const chordChangeRate = duration > 0 ? (chordChanges / duration) * 60 : 0;

  // ---------------------------------------------------------------- Melody
  report(0.55, 'Extracting predominant melody');
  const melodyTrack = extractMelody(peakStore, frames, { hop: HOP, frameSize: FRAME, sampleRate, tuningSemis: tuningOffsetCents / 100 });
  const melody = segmentNotes(melodyTrack, { minDuration: 0.08 });
  if (melody.length && melody[0].start < 0.1) melody[0].start = 0; // window edge effect at t = 0

  // Raga is judged on phrases and on where they end, so it gets its own reading: no drone, and a singer's range.
  report(0.72, 'Separating the voice from the drone');
  const lead = extractMelody(removeDrone(peakStore, frames, findDrone(peakStore, frames, melodyTrack.midi.map((v) => v + tuningOffsetCents / 100))), frames, {
    hop: HOP, frameSize: FRAME, sampleRate, tuningSemis: tuningOffsetCents / 100, minMidi: 45, voiceCentre: 60, voiceSpread: 10, voicingRatio: 0.3,
  });

  // ---------------------------------------------------------------- Bass
  report(0.82, 'Tracking bass line');
  const lp = biquad(biquad(samples, sampleRate, 'lowpass', 260), sampleRate, 'lowpass', 260);
  const bassTrack = trackPitch(lp, sampleRate, {
    frameSize: 4096, hop: 1024, fmin: 36, fmax: 260, silenceDb: rmsDb - 32, minConfidence: 0.55, a4: a4Hz,
    onProgress: (p) => report(0.82 + 0.1 * p, 'Tracking bass line'),
  });
  // YIN on a long low-passed window reports a new bass note a little late: undo that latency.
  shiftTimes(bassTrack.times, -0.06);
  const bass = segmentNotes(bassTrack, { minDuration: 0.12, medianWidth: 5 });
  if (bass.length && bass[0].start < 0.12) bass[0].start = 0;
  let bassVoiced = 0, bassTonic = 0;
  for (let i = 0; i < bassTrack.midi.length; i++) {
    const v = bassTrack.midi[i];
    if (Number.isNaN(v)) continue;
    bassVoiced++;
    if (mod(Math.round(v), 12) === tonicPc) bassTonic++;
  }

  // ---------------------------------------------------------------- Tempo, spectrum, features
  report(0.94, 'Estimating tempo');
  const tempo = estimateTempo(flux, fps, duration);
  // Flux is attributed to frame starts, and (with log compression) an onset registers as soon
  // as it enters the analysis window, i.e. about one frame before it actually happens.
  const beatShift = (FRAME - HOP) / sampleRate;
  tempo.beats = tempo.beats.map((b) => b + beatShift).filter((b) => b <= duration);
  if (tempo.beats.length && tempo.beats[0] - tempo.beatPeriod >= 0) tempo.beats.unshift(tempo.beats[0] - tempo.beatPeriod);
  const spectrum = { binHz, avgLog };
  const spectralPeaks = topSpectralPeaks(spectrum, 14, 40, 4200, keys[0].preferFlats);

  let voiced = 0;
  for (let i = 0; i < melodyTrack.midi.length; i++) if (!Number.isNaN(melodyTrack.midi[i])) voiced++;

  const result: AnalysisResult = {
    duration,
    sampleRate,
    tuningOffsetCents,
    a4Hz,
    chroma12: chroma.chroma12,
    chroma24: chroma.chroma24,
    chromagram: { frames, hop: HOP, sampleRate, data: chroma.chromagram },
    keys,
    chords: merged,
    melody,
    bass,
    melodyCurve: { times: melodyTrack.times, midi: melodyTrack.midi },
    leadCurve: { times: lead.times, midi: lead.midi },
    tempo,
    spectrum,
    spectralPeaks,
    features: {
      glideIndex: glideIndex(melodyTrack),
      chordChangeRate,
      triadicity,
      droneIndex: bassVoiced ? bassTonic / bassVoiced : 0,
      voicedFraction: melodyTrack.midi.length ? voiced / melodyTrack.midi.length : 0,
    },
    waveform: waveformPeaks(samples, 1200),
    rmsDb,
  };
  report(1, 'Done');
  return result;
}
