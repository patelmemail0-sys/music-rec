/** Iterative radix-2 complex FFT with cached twiddles and bit-reversal table. */
export class FFT {
  readonly size: number;
  private rev: Uint32Array;
  private cos: Float32Array;
  private sin: Float32Array;

  constructor(size: number) {
    if (size <= 0 || (size & (size - 1)) !== 0) throw new Error(`FFT size must be a power of two, got ${size}`);
    this.size = size;
    const bits = Math.round(Math.log2(size));
    this.rev = new Uint32Array(size);
    for (let i = 0; i < size; i++) {
      let r = 0, x = i;
      for (let b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>>= 1; }
      this.rev[i] = r;
    }
    this.cos = new Float32Array(size / 2);
    this.sin = new Float32Array(size / 2);
    for (let k = 0; k < size / 2; k++) {
      const a = (2 * Math.PI * k) / size;
      this.cos[k] = Math.cos(a);
      this.sin[k] = Math.sin(a);
    }
  }

  /** In-place transform. `inverse` scales by 1/N. */
  transform(re: Float32Array, im: Float32Array, inverse = false): void {
    const n = this.size;
    const rev = this.rev;
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        const tr = re[i]; re[i] = re[j]; re[j] = tr;
        const ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }
    const cos = this.cos, sin = this.sin;
    const sign = inverse ? 1 : -1;
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1;
      const step = n / len;
      for (let i = 0; i < n; i += len) {
        for (let j = 0; j < half; j++) {
          const k = j * step;
          const wr = cos[k], wi = sign * sin[k];
          const a = i + j, b = a + half;
          const xr = re[b] * wr - im[b] * wi;
          const xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi;
          re[a] += xr; im[a] += xi;
        }
      }
    }
    if (inverse) {
      for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
    }
  }
}

export function hannWindow(n: number): Float32Array {
  const w = new Float32Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  return w;
}

/** Magnitude spectrum (bins 0..N/2) of a real frame; reuses scratch buffers. */
export class SpectrumAnalyzer {
  readonly fft: FFT;
  readonly window: Float32Array;
  private re: Float32Array;
  private im: Float32Array;
  readonly bins: number;

  constructor(readonly frameSize: number) {
    this.fft = new FFT(frameSize);
    this.window = hannWindow(frameSize);
    this.re = new Float32Array(frameSize);
    this.im = new Float32Array(frameSize);
    this.bins = frameSize / 2 + 1;
  }

  magnitude(samples: Float32Array, offset: number, out: Float32Array): void {
    const n = this.frameSize;
    const re = this.re, im = this.im, w = this.window;
    for (let i = 0; i < n; i++) {
      const idx = offset + i;
      re[i] = idx < samples.length && idx >= 0 ? samples[idx] * w[i] : 0;
      im[i] = 0;
    }
    this.fft.transform(re, im);
    for (let k = 0; k < this.bins; k++) out[k] = Math.hypot(re[k], im[k]);
  }
}
