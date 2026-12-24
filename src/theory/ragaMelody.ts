/**
 * What recorded performances of a raga sound like, learned from concerts and song previews by scripts/ragas/train.ts.
 *
 * A melody is drawn as a map: which pitch sounds now against which pitch sounded 0.3 seconds earlier (the time-delayed
 * melody surface of Gulati et al., ISMIR 2016). Held notes lie on the diagonal; glides and favourite turns lie beside it,
 * including the slides between notes that a written scale cannot show. Each recorded raga has a map of weights, trained to
 * answer one question, "is this melody in this raga, from this Sa?", so a raga nobody recorded is neither helped nor hurt.
 */
import type { PitchCurve } from '../audio/types';
import { mod } from './pitch';

/** Quarter-semitone steps: fine enough to see a slide, coarse enough for ninety seconds of singing to fill. */
export const BINS = 48;
const CELLS = BINS * BINS, LAG_SECONDS = 0.3;
/** Less than this many seconds of melody draws too thin a map. */
const MIN_SECONDS = 10;

const KERNEL = Array.from({ length: 9 }, (_, i) => Math.exp(-((i - 4) ** 2) / 2));
function blur(s: Float32Array): Float32Array {
  for (const alongRows of [true, false]) {
    const out = new Float32Array(CELLS);
    for (let p = 0; p < BINS; p++) for (let q = 0; q < BINS; q++) {
      let v = 0;
      for (let k = 0; k < 9; k++) { const w = (q + k - 4 + BINS) % BINS; v += KERNEL[k] * (alongRows ? s[p * BINS + w] : s[w * BINS + p]); }
      out[alongRows ? p * BINS + q : q * BINS + p] = v;
    }
    s = out;
  }
  return s;
}

/** The map of a melody with C as its zero, or null when there is too little of it. turnMap() reads it from another Sa. */
export function melodyMap(curve: PitchCurve): Float32Array | null {
  const hop = curve.times.length > 1 ? curve.times[1] - curve.times[0] : 0;
  if (!(hop > 0)) return null;
  const heard: number[] = [];
  for (const v of curve.midi) if (!Number.isNaN(v)) heard.push(mod(Math.round((v * BINS) / 12), BINS));
  if (heard.length * hop < MIN_SECONDS) return null;
  const lag = Math.max(1, Math.round(LAG_SECONDS / hop)), count = new Float32Array(CELLS);
  for (let i = lag; i < heard.length; i++) count[heard[i] * BINS + heard[i - lag]]++;
  // The power keeps long held notes from drowning the movement between them.
  const map = blur(count.map((v) => (v ? v ** 0.75 : 0)));
  const total = map.reduce((a, v) => a + v, 0);
  return map.map((v) => Math.sqrt(v / total));
}

/** The same melody as heard from a Sa `semitones` higher. */
export function turnMap(map: Float32Array, semitones: number): Float32Array {
  const d = (mod(semitones, 12) * BINS) / 12, out = new Float32Array(CELLS);
  for (let i = 0; i < BINS; i++) for (let j = 0; j < BINS; j++) out[i * BINS + j] = map[((i + d) % BINS) * BINS + ((j + d) % BINS)];
  return out;
}

export interface RagaMap { /** How many performers it was learned from. */ performers: number; bias: number; weights: Float32Array }
export interface Melodies { mean: Float32Array; ragas: Map<string, RagaMap> }

/** melodies.json: every map is stored as one signed byte per cell, times `scale`. */
export interface MelodiesFile {
  source: string;
  licence: string;
  /** Whole concerts, and song previews. */
  recordings: number;
  previews: number;
  performers: number;
  mean: Packed;
  ragas: Record<string, Packed & { performers: number; bias: number }>;
}
interface Packed { scale: number; cells: string }

export function packMap(v: Float32Array): Packed {
  const scale = v.reduce((a, x) => Math.max(a, Math.abs(x)), 0) / 127 || 1;
  let bytes = '';
  for (const x of v) bytes += String.fromCharCode(Math.round(x / scale) & 255);
  return { scale: +scale.toPrecision(6), cells: btoa(bytes) };
}
function unpackMap({ scale, cells }: Packed): Float32Array {
  const bytes = atob(cells);
  if (bytes.length !== CELLS) throw new Error(`a melody map has ${bytes.length} cells instead of ${CELLS}`);
  return Float32Array.from({ length: CELLS }, (_, i) => ((bytes.charCodeAt(i) << 24) >> 24) * scale);
}
export const readMelodies = (f: MelodiesFile): Melodies => ({
  mean: unpackMap(f.mean),
  ragas: new Map(Object.entries(f.ragas).map(([id, r]) => [id, { performers: r.performers, bias: r.bias, weights: unpackMap(r) }])),
});

/** Log-odds that the melody is in each recorded raga. `map` is already turned to the Sa in question. */
export function ragaOdds(map: Float32Array, m: Melodies): Map<string, number> {
  const x = map.map((v, i) => v - m.mean[i]), out = new Map<string, number>();
  for (const [id, r] of m.ragas) { let z = r.bias; for (let i = 0; i < CELLS; i++) z += r.weights[i] * x[i]; out.set(id, z); }
  return out;
}

/**
 * What those odds add to a raga's score. The training saw many wrong answers for each right one, so a melody that could go
 * either way comes out below zero, at -ODDS_EVEN. One bad mismatch lowers a raga but may not rule it out alone.
 */
const ODDS_EVEN = 3.5, ODDS_FLOOR = -4, ODDS_WEIGHT = 1;
export const melodyEvidence = (odds: number): number => ODDS_WEIGHT * Math.max(odds + ODDS_EVEN, ODDS_FLOOR);
