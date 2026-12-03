/** Tempo and beat grid from a spectral-flux onset envelope. */

export interface TempoResult {
  bpm: number;
  confidence: number;
  /** Beat times in seconds covering the whole duration. */
  beats: number[];
  beatPeriod: number;
}

export function estimateTempo(flux: Float32Array, fps: number, duration: number, minBpm = 55, maxBpm = 200): TempoResult {
  const n = flux.length;
  if (n < fps * 4) return { bpm: 120, confidence: 0, beats: beatGrid(0, 0.5, duration), beatPeriod: 0.5 };
  // Detrend with a local mean and half-wave rectify.
  const win = Math.round(fps * 0.5);
  const env = new Float32Array(n);
  let acc = 0;
  const q: number[] = [];
  for (let i = 0; i < n; i++) {
    q.push(flux[i]); acc += flux[i];
    if (q.length > win) acc -= q.shift()!;
    env[i] = Math.max(0, flux[i] - acc / q.length);
  }
  const lagMin = Math.floor((60 / maxBpm) * fps);
  const lagMax = Math.ceil((60 / minBpm) * fps);
  let bestLag = lagMin, bestScore = -Infinity, sum = 0;
  const scores: number[] = [];
  for (let lag = lagMin; lag <= lagMax; lag++) {
    let r = 0;
    for (let i = 0; i + lag < n; i++) r += env[i] * env[i + lag];
    r /= n - lag;
    const bpm = (60 * fps) / lag;
    // Log-normal prior around ~115 BPM.
    const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 115) / 0.55, 2));
    const s = r * prior;
    scores.push(s); sum += s;
    if (s > bestScore) { bestScore = s; bestLag = lag; }
  }
  const mean = sum / Math.max(1, scores.length);
  const confidence = bestScore > 0 ? Math.max(0, Math.min(1, (bestScore - mean) / bestScore)) : 0;
  // Refine lag with parabolic interpolation on the raw autocorrelation neighbourhood.
  let lag = bestLag;
  const idx = bestLag - lagMin;
  if (idx > 0 && idx < scores.length - 1) {
    const a = scores[idx - 1], b = scores[idx], c = scores[idx + 1];
    const den = a - 2 * b + c;
    if (Math.abs(den) > 1e-12) lag = bestLag + (0.5 * (a - c)) / den;
  }
  const beatPeriod = lag / fps;
  // Phase: maximize onset energy on the grid.
  let bestPhase = 0, bestE = -1;
  for (let p = 0; p < lag; p++) {
    let e = 0;
    for (let i = p; i < n; i += lag) e += env[Math.round(i)] ?? 0;
    if (e > bestE) { bestE = e; bestPhase = p; }
  }
  const bpm = 60 / beatPeriod;
  const beats = trackBeats(env, fps, lag, bestPhase, duration);
  return { bpm, confidence, beats, beatPeriod };
}

/**
 * Predict-and-correct beat tracking: step forward by the period and pull each beat toward the
 * strongest onset in a small window, so the grid follows drift and modest tempo changes.
 */
export function trackBeats(env: Float32Array, fps: number, period: number, phaseFrames: number, duration: number): number[] {
  const n = env.length;
  const beatsFrames: number[] = [];
  const win = Math.max(1, Math.round(period * 0.12));
  // Baseline for deciding whether a window holds a real onset.
  let sum = 0; for (let i = 0; i < n; i++) sum += env[i];
  const mean = sum / Math.max(1, n);
  let t = phaseFrames;
  while (t - period >= 0) t -= period;
  let prev = t;
  let first = true;
  while (prev < n + period) {
    let predicted = first ? prev : prev + period;
    first = false;
    const lo = Math.max(0, Math.round(predicted - win)), hi = Math.min(n - 1, Math.round(predicted + win));
    let best = -1, bestV = 0;
    for (let i = lo; i <= hi; i++) if (env[i] > bestV) { bestV = env[i]; best = i; }
    if (best >= 0 && bestV > mean * 1.5) predicted += 0.7 * (best - predicted);
    beatsFrames.push(predicted);
    prev = predicted;
  }
  return beatsFrames.map((f) => f / fps).filter((s) => s >= 0 && s <= duration + 1);
}

export function beatGrid(firstBeat: number, period: number, duration: number): number[] {
  const beats: number[] = [];
  if (!(period > 0)) return beats;
  let t = firstBeat;
  while (t - period >= 0) t -= period; // extend backwards to the start
  for (; t <= duration; t += period) beats.push(t);
  return beats;
}
