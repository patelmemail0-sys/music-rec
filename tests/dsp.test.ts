import { describe, it, expect } from 'vitest';
import { FFT } from '../src/audio/fft';
import { YinFFT, trackPitch } from '../src/audio/pitch';
import { segmentNotes } from '../src/audio/notes';
import { analyze } from '../src/audio/analyze';
import { estimateTempo } from '../src/audio/tempo';
import { harmonicSeries } from '../src/audio/harmonics';
import { sine, tone, mix, concat, midiHz } from './synth-signals';

const SR = 22050;

describe('FFT', () => {
  it('round-trips and finds a sine bin', () => {
    const n = 1024;
    const fft = new FFT(n);
    const re = new Float32Array(n), im = new Float32Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.sin((2 * Math.PI * 16 * i) / n);
    fft.transform(re, im);
    let maxK = 0;
    for (let k = 1; k < n / 2; k++) if (Math.hypot(re[k], im[k]) > Math.hypot(re[maxK], im[maxK])) maxK = k;
    expect(maxK).toBe(16);
    fft.transform(re, im, true);
    expect(re[1]).toBeCloseTo(Math.sin((2 * Math.PI * 16) / n), 4);
  });
});

describe('YIN pitch', () => {
  it('detects 440 Hz and 110 Hz', () => {
    const yin = new YinFFT(2048, SR, 60, 1200);
    const a = sine(440, 0.2, SR);
    const r = yin.process(a, 0);
    expect(r.f0).toBeCloseTo(440, 0);
    expect(r.confidence).toBeGreaterThan(0.9);
    const low = new YinFFT(4096, SR, 35, 300);
    const b = tone(110, 0.4, SR);
    expect(low.process(b, 0).f0).toBeCloseTo(110, 0);
  });
  it('segments a melody into notes', () => {
    const notes = [60, 62, 64, 65, 67];
    const sig = concat(...notes.map((m) => tone(midiHz(m), 0.3, SR)));
    const track = trackPitch(sig, SR, { frameSize: 2048, hop: 512, fmin: 80, fmax: 1100, silenceDb: -60, minConfidence: 0.6 });
    const events = segmentNotes(track, { minDuration: 0.08 });
    expect(events.map((e) => e.midi)).toEqual(notes);
    expect(events[0].start).toBeLessThan(0.1);
  });
});

describe('tempo', () => {
  it('finds 120 BPM from a click-like flux', () => {
    const fps = SR / 512;
    const seconds = 20;
    const flux = new Float32Array(Math.floor(seconds * fps));
    for (let t = 0.1; t < seconds; t += 0.5) flux[Math.round(t * fps)] = 1;
    const r = estimateTempo(flux, fps, seconds);
    expect(r.bpm).toBeGreaterThan(117);
    expect(r.bpm).toBeLessThan(123);
  });
});

describe('full analysis', () => {
  it('recovers key, chords and melody from a synthetic C-major progression', () => {
    const chordDur = 1.0;
    const progression = [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55]]; // C F G C
    const melodyNotes = [72, 74, 76, 77, 79, 77, 76, 72];
    const chordSig = concat(...progression.map((ch) => mix(...ch.map((m) => tone(midiHz(m), chordDur, SR, 0.15)))));
    const melSig = concat(...melodyNotes.map((m) => tone(midiHz(m), chordDur / 2, SR, 0.35)));
    const bassSig = concat(...progression.map((ch) => tone(midiHz(ch[0] - 12), chordDur, SR, 0.25, [1, 0.3])));
    const sig = mix(chordSig, melSig, bassSig);
    const res = analyze(sig, SR);
    expect(res.keys[0].name).toBe('C major');
    expect(Math.abs(res.tuningOffsetCents)).toBeLessThan(5);
    const roots = res.chords.filter((c) => c.end - c.start > 0.4).map((c) => c.rootPc);
    expect(roots[0]).toBe(0);
    expect(roots).toContain(5);
    expect(roots).toContain(7);
    const mel = res.melody.map((n) => n.midi);
    for (const m of melodyNotes) expect(mel).toContain(m);
    expect(res.bass.length).toBeGreaterThan(0);
    expect(res.bass[0].midi % 12).toBe(0);
    const series = harmonicSeries(res.spectrum, midiHz(36));
    expect(series[0].n).toBe(1);
    expect(series.length).toBeGreaterThan(8);
  });
});
