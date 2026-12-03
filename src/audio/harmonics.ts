/** Harmonic-series analysis against the averaged spectrum. */
import { freqToMidi, midiToFreq, midiToName, mod, keyPrefersFlats } from '../theory/pitch';

export interface AvgSpectrum {
  /** Hz per bin. */
  binHz: number;
  /** Mean log-magnitude per bin. */
  avgLog: Float32Array;
}

export interface SpectralPeak {
  freq: number;
  midi: number;
  centsOff: number;
  name: string;
  /** 0–1 relative to strongest peak. */
  energy: number;
}

export interface HarmonicPartial {
  n: number;
  freq: number;
  midi: number;
  centsOff: number;
  name: string;
  /** Interval from the fundamental (reduced to one octave). */
  interval: string;
  /** Deviation of the natural harmonic from 12-TET in cents. */
  justDeviation: number;
  /** 0–1 measured energy near this partial. */
  energy: number;
}

const INTERVAL_NAMES = ['unison / octave', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone', 'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th'];

function energyNear(spec: AvgSpectrum, freq: number, toleranceCents = 35): number {
  const lo = freq * Math.pow(2, -toleranceCents / 1200), hi = freq * Math.pow(2, toleranceCents / 1200);
  const kLo = Math.max(1, Math.floor(lo / spec.binHz)), kHi = Math.min(spec.avgLog.length - 1, Math.ceil(hi / spec.binHz));
  let best = 0;
  for (let k = kLo; k <= kHi; k++) if (spec.avgLog[k] > best) best = spec.avgLog[k];
  return best;
}

export function topSpectralPeaks(spec: AvgSpectrum, count = 12, fmin = 40, fmax = 4200, flats = false): SpectralPeak[] {
  const a = spec.avgLog;
  const kMin = Math.max(2, Math.floor(fmin / spec.binHz)), kMax = Math.min(a.length - 2, Math.ceil(fmax / spec.binHz));
  const cands: Array<{ freq: number; val: number }> = [];
  for (let k = kMin; k <= kMax; k++) {
    if (a[k] > a[k - 1] && a[k] >= a[k + 1]) {
      const den = a[k - 1] - 2 * a[k] + a[k + 1];
      const p = Math.abs(den) > 1e-12 ? (0.5 * (a[k - 1] - a[k + 1])) / den : 0;
      cands.push({ freq: (k + p) * spec.binHz, val: a[k] - 0.25 * (a[k - 1] - a[k + 1]) * p });
    }
  }
  cands.sort((x, y) => y.val - x.val);
  const max = cands[0]?.val ?? 1;
  const picked: SpectralPeak[] = [];
  for (const c of cands) {
    if (picked.length >= count) break;
    // Skip near-duplicates within 40 cents.
    if (picked.some((p) => Math.abs(1200 * Math.log2(p.freq / c.freq)) < 40)) continue;
    const m = freqToMidi(c.freq);
    const r = Math.round(m);
    picked.push({ freq: c.freq, midi: r, centsOff: (m - r) * 100, name: midiToName(r, flats), energy: max > 0 ? c.val / max : 0 });
  }
  return picked.sort((x, y) => x.freq - y.freq);
}

/** Choose the fundamental for the tonic: lowest strong spectral peak of that pitch class, else octave 2. */
export function tonicFundamental(spec: AvgSpectrum, tonicPc: number, peaks: SpectralPeak[]): number {
  const strong = peaks.filter((p) => mod(p.midi, 12) === tonicPc && p.energy > 0.45 && p.freq >= 50 && p.freq <= 300).sort((a, b) => a.freq - b.freq);
  if (strong.length) return midiToFreq(strong[0].midi);
  void spec;
  return midiToFreq(36 + tonicPc);
}

export function harmonicSeries(spec: AvgSpectrum, f0: number, partials = 16, mode: 'major' | 'minor' = 'major'): HarmonicPartial[] {
  const tonicMidi = Math.round(freqToMidi(f0));
  const flats = keyPrefersFlats(mod(tonicMidi, 12), mode);
  const out: HarmonicPartial[] = [];
  let maxE = 0;
  for (let n = 1; n <= partials; n++) {
    const freq = f0 * n;
    if (freq > spec.binHz * (spec.avgLog.length - 2)) break;
    const m = freqToMidi(freq);
    const r = Math.round(m);
    const rel = mod(r - tonicMidi, 12);
    const e = energyNear(spec, freq);
    maxE = Math.max(maxE, e);
    out.push({ n, freq, midi: r, centsOff: (m - r) * 100, name: midiToName(r, flats), interval: INTERVAL_NAMES[rel], justDeviation: (m - r) * 100, energy: e });
  }
  return out.map((p) => ({ ...p, energy: maxE > 0 ? p.energy / maxE : 0 }));
}
