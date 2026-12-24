/**
 * Predominant-melody extraction for polyphonic audio: harmonic-summation salience over
 * spectral peaks, then Viterbi smoothing with an explicit unvoiced state.
 * (A compact take on the MELODIA idea; good enough for lead vocals and lead lines.)
 */
import type { PeakStore } from './chroma';
import type { PitchTrack } from './pitch';

export interface MelodyOptions {
  hop: number;
  frameSize: number;
  sampleRate: number;
  /** MIDI range for candidate fundamentals. */
  minMidi?: number;
  maxMidi?: number;
  harmonics?: number;
  /** Transition penalty per semitone. */
  jumpPenalty?: number;
  /** Fraction of the 90th-percentile salience below which a frame is unvoiced. */
  voicingRatio?: number;
  /** Centre and spread (MIDI) of the mild preference for where a lead voice usually sits. */
  voiceCentre?: number;
  voiceSpread?: number;
  /** Semitones to subtract so that A4 = tuning-corrected 440. */
  tuningSemis?: number;
}

export function extractMelody(peaks: PeakStore, frames: number, o: MelodyOptions): PitchTrack {
  const minMidi = o.minMidi ?? 50;   // ~147 Hz
  const maxMidi = o.maxMidi ?? 86;   // ~1175 Hz
  const nH = o.harmonics ?? 6;
  const jump = o.jumpPenalty ?? 0.12;
  const tuning = o.tuningSemis ?? 0;
  const centre = o.voiceCentre ?? 68, spread = o.voiceSpread ?? 14; // ~G3–C6
  const hRatio = new Float64Array(nH);
  const hWeight = new Float64Array(nH);
  for (let h = 0; h < nH; h++) { hRatio[h] = 12 * Math.log2(h + 1); hWeight[h] = Math.pow(0.65, h); }

  // Candidate salience per frame.
  const candMidi: Float32Array[] = new Array(frames);
  const candSal: Float32Array[] = new Array(frames);
  const frameMax = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    const s = peaks.offsets[f], e = peaks.offsets[f + 1];
    const count = e - s;
    const cm: number[] = [], cs: number[] = [];
    for (let i = s; i < e; i++) {
      const m = peaks.midi[i] - tuning;
      if (m < minMidi || m > maxMidi) continue;
      let sal = 0;
      for (let h = 0; h < nH; h++) {
        const target = m + hRatio[h];
        let best = 0;
        for (let j = s; j < e; j++) {
          const d = Math.abs(peaks.midi[j] - tuning - target);
          if (d < 0.35 && peaks.weight[j] > best) best = peaks.weight[j];
        }
        sal += best * hWeight[h];
      }
      const prior = Math.exp(-0.5 * Math.pow((m - centre) / spread, 2));
      sal *= 0.6 + 0.4 * prior;
      cm.push(m); cs.push(sal);
    }
    void count;
    candMidi[f] = Float32Array.from(cm);
    candSal[f] = Float32Array.from(cs);
    frameMax[f] = cs.length ? Math.max(...cs) : 0;
  }

  // Voicing threshold from the salience distribution.
  const sorted = Array.from(frameMax).filter((v) => v > 0).sort((a, b) => a - b);
  const p90 = sorted.length ? sorted[Math.floor(sorted.length * 0.9)] : 0;
  const unvoicedScore = p90 * (o.voicingRatio ?? 0.22);

  // Viterbi: states = candidates of a frame + one unvoiced state (index = count).
  const back: Int16Array[] = new Array(frames);
  let prevScore = new Float64Array(1); prevScore[0] = 0; // frame -1: only "unvoiced"
  let prevMidi = new Float32Array(0);
  const scores: Float64Array[] = new Array(frames);
  for (let f = 0; f < frames; f++) {
    const cm = candMidi[f], cs = candSal[f];
    const n = cm.length;
    const score = new Float64Array(n + 1);
    const bp = new Int16Array(n + 1);
    const prevN = prevMidi.length;
    for (let j = 0; j <= n; j++) {
      let best = -Infinity, arg = prevN; // default: from unvoiced
      // From unvoiced (prev index prevN): no transition cost.
      best = prevScore[prevN];
      for (let i = 0; i < prevN; i++) {
        const cost = j < n ? Math.min(2.5, jump * Math.abs(cm[j] - prevMidi[i])) * p90 : 0.15 * p90;
        const v = prevScore[i] - cost;
        if (v > best) { best = v; arg = i; }
      }
      score[j] = best + (j < n ? cs[j] : unvoicedScore);
      bp[j] = arg;
    }
    back[f] = bp; scores[f] = score;
    prevScore = score; prevMidi = cm;
  }

  // Backtrack.
  const midi = new Float32Array(frames).fill(NaN);
  const confidence = new Float32Array(frames);
  const times = new Float32Array(frames);
  if (frames > 0) {
    let idx = 0, best = -Infinity;
    for (let j = 0; j < prevScore.length; j++) if (prevScore[j] > best) { best = prevScore[j]; idx = j; }
    for (let f = frames - 1; f >= 0; f--) {
      const n = candMidi[f].length;
      if (idx < n) { midi[f] = candMidi[f][idx]; confidence[f] = p90 > 0 ? Math.min(1, candSal[f][idx] / p90) : 0; }
      idx = back[f][idx];
    }
  }
  for (let f = 0; f < frames; f++) times[f] = (f * o.hop + o.frameSize / 2) / o.sampleRate;
  return { times, midi, confidence };
}
