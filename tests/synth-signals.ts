/** Helpers for generating test signals. */
export function sine(freq: number, seconds: number, sr: number, amp = 0.5): Float32Array {
  const n = Math.floor(seconds * sr);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / sr);
  return out;
}

/** Sum of harmonics for a richer, more realistic tone. */
export function tone(freq: number, seconds: number, sr: number, amp = 0.4, harmonics = [1, 0.5, 0.3, 0.2, 0.1]): Float32Array {
  const n = Math.floor(seconds * sr);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let h = 0; h < harmonics.length; h++) v += harmonics[h] * Math.sin((2 * Math.PI * freq * (h + 1) * i) / sr);
    // Short fade in/out to avoid clicks.
    const env = Math.min(1, i / (0.01 * sr), (n - i) / (0.01 * sr));
    out[i] = amp * v * env;
  }
  return out;
}

export function mix(...parts: Float32Array[]): Float32Array {
  const n = Math.max(...parts.map((p) => p.length));
  const out = new Float32Array(n);
  for (const p of parts) for (let i = 0; i < p.length; i++) out[i] += p[i];
  return out;
}

export function concat(...parts: Float32Array[]): Float32Array {
  const n = parts.reduce((a, p) => a + p.length, 0);
  const out = new Float32Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
