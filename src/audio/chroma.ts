/**
 * Spectral peak picking with parabolic interpolation, tuning estimation and
 * quarter-tone (24-bin) chroma built from the interpolated peak frequencies.
 */
import { mod } from '../theory/pitch';

export interface PeakStore {
  /** Per-peak pitch in fractional MIDI (A4 = 440). */
  midi: Float32Array;
  weight: Float32Array;
  /** Frame start offsets into the arrays (length frames + 1). */
  offsets: Uint32Array;
  count: number;
}

export class PeakCollector {
  private midi: Float32Array;
  private weight: Float32Array;
  readonly offsets: Uint32Array;
  count = 0;
  private frame = 0;

  constructor(frames: number, capacity: number) {
    this.midi = new Float32Array(capacity);
    this.weight = new Float32Array(capacity);
    this.offsets = new Uint32Array(frames + 1);
  }

  push(midi: number, weight: number): void {
    if (this.count >= this.midi.length) {
      const nm = new Float32Array(this.midi.length * 2); nm.set(this.midi); this.midi = nm;
      const nw = new Float32Array(this.weight.length * 2); nw.set(this.weight); this.weight = nw;
    }
    this.midi[this.count] = midi;
    this.weight[this.count] = weight;
    this.count++;
  }

  endFrame(): void {
    this.frame++;
    this.offsets[this.frame] = this.count;
  }

  finish(): PeakStore {
    for (let f = this.frame + 1; f < this.offsets.length; f++) this.offsets[f] = this.count;
    return { midi: this.midi.subarray(0, this.count), weight: this.weight.subarray(0, this.count), offsets: this.offsets, count: this.count };
  }
}

export interface PeakPickOptions {
  sampleRate: number;
  frameSize: number;
  fmin: number;
  fmax: number;
  /** Relative-to-frame-max threshold. */
  relThreshold: number;
  /** Absolute magnitude floor. */
  absThreshold: number;
  maxPeaks: number;
}

/**
 * Pick local maxima in a magnitude spectrum and push them (as MIDI + compressed weight)
 * into the collector. Returns the number of peaks pushed.
 */
export function pickPeaks(mag: Float32Array, out: PeakCollector, o: PeakPickOptions): number {
  const binHz = o.sampleRate / o.frameSize;
  const kMin = Math.max(2, Math.floor(o.fmin / binHz));
  const kMax = Math.min(mag.length - 2, Math.ceil(o.fmax / binHz));
  let frameMax = 0;
  for (let k = kMin; k <= kMax; k++) if (mag[k] > frameMax) frameMax = mag[k];
  const thr = Math.max(o.absThreshold, frameMax * o.relThreshold);
  if (frameMax <= o.absThreshold) return 0;
  // Collect candidates then keep the strongest maxPeaks.
  const cand: Array<[number, number]> = [];
  for (let k = kMin; k <= kMax; k++) {
    const b = mag[k];
    if (b < thr) continue;
    const a = mag[k - 1], c = mag[k + 1];
    if (b <= a || b < c) continue;
    // Reject Hann-window sidelobes: a much stronger bin within a few bins owns this energy.
    let masked = false;
    for (let j = Math.max(1, k - 4); j <= Math.min(mag.length - 1, k + 4); j++) {
      if (mag[j] > b * 6) { masked = true; break; }
    }
    if (masked) continue;
    const den = a - 2 * b + c;
    const p = Math.abs(den) > 1e-12 ? (0.5 * (a - c)) / den : 0;
    const freq = (k + p) * binHz;
    const peakMag = b - 0.25 * (a - c) * p;
    cand.push([freq, peakMag]);
  }
  if (cand.length > o.maxPeaks) cand.sort((x, y) => y[1] - x[1]).length = o.maxPeaks;
  let n = 0;
  for (const [freq, pm] of cand) {
    if (freq < o.fmin || freq > o.fmax) continue;
    const midi = 69 + 12 * Math.log2(freq / 440);
    // Root compression keeps loud fundamentals from swamping everything; roll off highs.
    let w = Math.pow(pm, 0.6);
    if (freq > 3000) w *= 3000 / freq;
    out.push(midi, w);
    n++;
  }
  return n;
}

/** Estimate the deviation from A440 (cents, in (−50, 50]) from strong peaks. */
export function estimateTuning(peaks: PeakStore): number {
  let sx = 0, sy = 0;
  for (let i = 0; i < peaks.count; i++) {
    const frac = peaks.midi[i] - Math.round(peaks.midi[i]); // −0.5..0.5 semitone
    const ang = frac * 2 * Math.PI;
    sx += Math.cos(ang) * peaks.weight[i];
    sy += Math.sin(ang) * peaks.weight[i];
  }
  if (sx === 0 && sy === 0) return 0;
  return (Math.atan2(sy, sx) / (2 * Math.PI)) * 100;
}

export interface ChromaResult {
  chroma24: number[];
  chroma12: number[];
  /** frames × 12, row-major. */
  chromagram: Float32Array;
  frames: number;
}

/** Build global and per-frame chroma after correcting for the tuning offset. */
export function buildChroma(peaks: PeakStore, frames: number, tuningCents: number): ChromaResult {
  const c24 = new Array<number>(24).fill(0);
  const gram = new Float32Array(frames * 12);
  const offSemis = tuningCents / 100;
  for (let f = 0; f < frames; f++) {
    const s = peaks.offsets[f], e = peaks.offsets[f + 1];
    for (let i = s; i < e; i++) {
      const m = peaks.midi[i] - offSemis;
      const w = peaks.weight[i];
      const q = mod(Math.round(m * 2), 24);
      c24[q] += w;
      gram[f * 12 + mod(Math.round(m), 12)] += w;
    }
  }
  const c12 = new Array<number>(12).fill(0);
  for (let b = 0; b < 24; b++) {
    if (b % 2 === 0) c12[b / 2] += c24[b];
    else { c12[mod((b - 1) / 2, 12)] += c24[b] / 2; c12[mod((b + 1) / 2, 12)] += c24[b] / 2; }
  }
  return { chroma24: c24, chroma12: c12, chromagram: gram, frames };
}

/** Moving-average smoothing along time of a frames×12 chromagram. */
export function smoothChromagram(gram: Float32Array, frames: number, width: number): Float32Array {
  const out = new Float32Array(gram.length);
  const half = width >> 1;
  const acc = new Float64Array(12);
  for (let f = 0; f < frames; f++) {
    acc.fill(0);
    let n = 0;
    for (let g = Math.max(0, f - half); g <= Math.min(frames - 1, f + half); g++) {
      for (let k = 0; k < 12; k++) acc[k] += gram[g * 12 + k];
      n++;
    }
    for (let k = 0; k < 12; k++) out[f * 12 + k] = acc[k] / n;
  }
  return out;
}
