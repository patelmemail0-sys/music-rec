/**
 * YIN fundamental-frequency estimator with the difference function computed via FFT
 * cross-correlation, so long frames stay cheap.
 */
import { FFT } from './fft';

export interface PitchFrame {
  /** Hz, or 0 when unvoiced. */
  f0: number;
  /** 1 − d′(τ): 1 is perfectly periodic. */
  confidence: number;
}

export class YinFFT {
  readonly frameSize: number;
  readonly half: number;
  private fft: FFT;
  private xr: Float32Array; private xi: Float32Array;
  private yr: Float32Array; private yi: Float32Array;
  private d: Float32Array;
  private cmnd: Float32Array;
  private prefix: Float64Array;
  readonly tauMin: number;
  readonly tauMax: number;

  constructor(frameSize: number, readonly sampleRate: number, fmin: number, fmax: number, readonly threshold = 0.15) {
    this.frameSize = frameSize;
    this.half = frameSize >> 1;
    const m = frameSize * 2;
    this.fft = new FFT(m);
    this.xr = new Float32Array(m); this.xi = new Float32Array(m);
    this.yr = new Float32Array(m); this.yi = new Float32Array(m);
    this.d = new Float32Array(this.half);
    this.cmnd = new Float32Array(this.half);
    this.prefix = new Float64Array(frameSize + 1);
    this.tauMin = Math.max(2, Math.floor(sampleRate / fmax));
    this.tauMax = Math.min(this.half - 1, Math.ceil(sampleRate / fmin));
  }

  process(samples: Float32Array, offset: number): PitchFrame {
    const n = this.frameSize, w = this.half, m = n * 2;
    const xr = this.xr, xi = this.xi, yr = this.yr, yi = this.yi;
    // Load frame (zero padded) into x and its first half into y.
    for (let i = 0; i < m; i++) {
      const idx = offset + i;
      const v = i < n && idx >= 0 && idx < samples.length ? samples[idx] : 0;
      xr[i] = v; xi[i] = 0;
      yr[i] = i < w ? v : 0; yi[i] = 0;
    }
    // Prefix sums of energy for E_tau.
    const pre = this.prefix;
    pre[0] = 0;
    for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + xr[i] * xr[i];
    // Cross-correlation r(tau) = sum_j y[j] x[j+tau] via FFT.
    this.fft.transform(xr, xi);
    this.fft.transform(yr, yi);
    for (let k = 0; k < m; k++) {
      // X * conj(Y)
      const ar = xr[k], ai = xi[k], br = yr[k], bi = -yi[k];
      xr[k] = ar * br - ai * bi;
      xi[k] = ar * bi + ai * br;
    }
    this.fft.transform(xr, xi, true);
    const e0 = pre[w];
    const d = this.d, cmnd = this.cmnd;
    d[0] = 0;
    for (let tau = 1; tau < w; tau++) {
      const eTau = pre[tau + w] - pre[tau];
      let v = e0 + eTau - 2 * xr[tau];
      if (v < 0) v = 0;
      d[tau] = v;
    }
    // Cumulative mean normalized difference.
    cmnd[0] = 1;
    let running = 0;
    for (let tau = 1; tau < w; tau++) {
      running += d[tau];
      cmnd[tau] = running > 0 ? (d[tau] * tau) / running : 1;
    }
    // Absolute threshold search.
    let tau = -1;
    for (let t = this.tauMin; t <= this.tauMax; t++) {
      if (cmnd[t] < this.threshold) {
        while (t + 1 <= this.tauMax && cmnd[t + 1] < cmnd[t]) t++;
        tau = t;
        break;
      }
    }
    if (tau === -1) {
      let best = Infinity;
      for (let t = this.tauMin; t <= this.tauMax; t++) if (cmnd[t] < best) { best = cmnd[t]; tau = t; }
      if (tau === -1) return { f0: 0, confidence: 0 };
    }
    // Parabolic interpolation.
    let refined = tau;
    if (tau > 0 && tau < w - 1) {
      const a = cmnd[tau - 1], b = cmnd[tau], c = cmnd[tau + 1];
      const den = a - 2 * b + c;
      if (Math.abs(den) > 1e-12) refined = tau + (0.5 * (a - c)) / den;
    }
    const conf = Math.max(0, Math.min(1, 1 - cmnd[tau]));
    return { f0: this.sampleRate / refined, confidence: conf };
  }
}

export interface PitchTrack {
  times: Float32Array;
  /** MIDI (fractional) or NaN when unvoiced. */
  midi: Float32Array;
  confidence: Float32Array;
}

export interface TrackOptions {
  frameSize: number;
  hop: number;
  fmin: number;
  fmax: number;
  /** Frames quieter than this (dBFS) are unvoiced. */
  silenceDb: number;
  /** Minimum YIN confidence to count as voiced. */
  minConfidence: number;
  a4?: number;
  onProgress?: (p: number) => void;
}

export function trackPitch(samples: Float32Array, sampleRate: number, opts: TrackOptions): PitchTrack {
  const yin = new YinFFT(opts.frameSize, sampleRate, opts.fmin, opts.fmax);
  const frames = Math.max(0, Math.floor((samples.length - opts.frameSize) / opts.hop) + 1);
  const times = new Float32Array(frames);
  const midi = new Float32Array(frames);
  const confidence = new Float32Array(frames);
  const a4 = opts.a4 ?? 440;
  const silenceLin = Math.pow(10, opts.silenceDb / 20);
  for (let i = 0; i < frames; i++) {
    const off = i * opts.hop;
    times[i] = (off + opts.frameSize / 2) / sampleRate;
    let e = 0;
    for (let j = 0; j < opts.frameSize; j++) { const v = samples[off + j]; e += v * v; }
    const r = Math.sqrt(e / opts.frameSize);
    if (r < silenceLin) { midi[i] = NaN; confidence[i] = 0; continue; }
    const { f0, confidence: c } = yin.process(samples, off);
    if (f0 <= 0 || c < opts.minConfidence) { midi[i] = NaN; confidence[i] = c; continue; }
    midi[i] = 69 + 12 * Math.log2(f0 / a4);
    confidence[i] = c;
    if (opts.onProgress && (i & 63) === 0) opts.onProgress(i / frames);
  }
  return { times, midi, confidence };
}
