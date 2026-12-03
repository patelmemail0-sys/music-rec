/** Simple RBJ biquad filters and utilities (no DOM dependency). */

export type BiquadType = 'lowpass' | 'highpass';

export function biquad(samples: Float32Array, sampleRate: number, type: BiquadType, fc: number, q = Math.SQRT1_2): Float32Array {
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const cw = Math.cos(w0), sw = Math.sin(w0);
  const alpha = sw / (2 * q);
  let b0: number, b1: number, b2: number;
  const a0 = 1 + alpha, a1 = -2 * cw, a2 = 1 - alpha;
  if (type === 'lowpass') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; }
  else { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; }
  const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0, na1 = a1 / a0, na2 = a2 / a0;
  const out = new Float32Array(samples.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x0 = samples[i];
    const y0 = nb0 * x0 + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    out[i] = y0;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
  }
  return out;
}

export function rms(samples: Float32Array, offset: number, length: number): number {
  let s = 0, n = 0;
  const end = Math.min(samples.length, offset + length);
  for (let i = Math.max(0, offset); i < end; i++) { s += samples[i] * samples[i]; n++; }
  return n ? Math.sqrt(s / n) : 0;
}

export function dbfs(x: number): number {
  return 20 * Math.log10(Math.max(1e-9, x));
}

/** Median of a small array (copies). */
export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Running median filter over a Float32Array with NaN passthrough. */
export function medianFilter(values: Float32Array, width: number): Float32Array {
  const out = new Float32Array(values.length);
  const half = width >> 1;
  const buf: number[] = [];
  for (let i = 0; i < values.length; i++) {
    buf.length = 0;
    for (let j = i - half; j <= i + half; j++) {
      if (j >= 0 && j < values.length && !Number.isNaN(values[j])) buf.push(values[j]);
    }
    out[i] = Number.isNaN(values[i]) || buf.length < Math.max(1, half) ? values[i] : median(buf);
  }
  return out;
}

/** Min/max envelope for waveform display. */
export function waveformPeaks(samples: Float32Array, points: number): Float32Array {
  const out = new Float32Array(points * 2);
  const step = samples.length / points;
  for (let p = 0; p < points; p++) {
    const s = Math.floor(p * step), e = Math.min(samples.length, Math.floor((p + 1) * step));
    let mn = 0, mx = 0;
    for (let i = s; i < e; i++) { const v = samples[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
    out[p * 2] = mn; out[p * 2 + 1] = mx;
  }
  return out;
}
