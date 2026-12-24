/**
 * Finds a tanpura in the spectral peaks and takes it out. Its strings never stop, so whatever keeps sounding
 * at one pitch while the voice is elsewhere is accompaniment, and what is left above that level is the voice or instrument
 * on top. Without this the melody tracker follows the drone through every breath, and a raga is known by where its
 * phrases end.
 */
import type { PeakStore } from './chroma';
import { mod } from '../theory/pitch';

export interface Texture {
  /** Share of the sound that is held at one pitch nearly all the time, as a tanpura's is (0–1). */
  drone: number;
  /** Share of the sound that is neither the melody nor the drone: chords, bass, other parts, drums (0–1). */
  accompaniment: number;
  /** How much of the accompaniment falls on three notes in a typical second (0–1). Near 1 for plain chords. */
  triads: number;
}

const LOW = 30, PER_SEMITONE = 5, BINS = 90 * PER_SEMITONE, STEPS = 200;
/** With fewer frames than this share to judge by, a pitch is not called a drone. */
const MIN_EVIDENCE = 0.05;
const bin = (midi: number) => Math.round((midi - LOW) * PER_SEMITONE);
/** The partials of a voice, and of one an octave lower in case the melody was heard an octave too high. */
const OVERTONES = Array.from({ length: 12 }, (_, h) => 12 * Math.log2(h + 1)), PARTIALS = OVERTONES.map((o) => o - 12);

/**
 * The loudness that is always there at each fifth of a semitone from MIDI 30. `voice` is the melody in the same pitch
 * units as the peaks. While the voice is on a note, that note and its partials say nothing about a drone, so those frames
 * are left out: a singer without a tanpura who dwells on Sa is not accompanied by Sa.
 *
 * A level is constant when it is reached in the share `constancy` of the remaining frames. Half is right for clearing the way
 * to a voice. To claim that there is a drone takes more, since a note shared by most chords of a song also sounds half the time.
 */
export function findDrone(peaks: PeakStore, frames: number, voice: ArrayLike<number>, constancy = 0.5): Float32Array {
  const level = new Float32Array(BINS);
  let top = 0;
  for (let i = 0; i < peaks.count; i++) if (peaks.weight[i] > top) top = peaks.weight[i];
  if (!top || !frames) return level;
  // For every pitch, how often each loudness was heard. A partial wanders by a bin, so its neighbours count too.
  const heard = new Uint32Array(BINS * STEPS), now = new Float32Array(BINS), canTell = new Uint32Array(BINS).fill(frames), own = new Int32Array(BINS).fill(-1);
  for (let f = 0; f < frames; f++) {
    if (!Number.isNaN(voice[f])) {
      for (const p of PARTIALS) for (let b = bin(voice[f] + p) - 3, k = 0; k < 7; k++, b++) if (b >= 0 && b < BINS && own[b] !== f) { own[b] = f; canTell[b]--; }
    }
    const s = peaks.offsets[f], e = peaks.offsets[f + 1];
    for (let i = s; i < e; i++) for (let b = bin(peaks.midi[i]) - 1, k = 0; k < 3; k++, b++) if (b >= 0 && b < BINS && own[b] !== f && peaks.weight[i] > now[b]) now[b] = peaks.weight[i];
    for (let i = s; i < e; i++) for (let b = bin(peaks.midi[i]) - 1, k = 0; k < 3; k++, b++) {
      if (b >= 0 && b < BINS && now[b] > 0) { heard[b * STEPS + Math.min(STEPS - 1, Math.floor((now[b] / top) * STEPS))]++; now[b] = 0; }
    }
  }
  for (let b = 0; b < BINS; b++) {
    if (canTell[b] < MIN_EVIDENCE * frames) continue;
    let n = 0;
    for (let l = STEPS - 1; l >= 0; l--) { n += heard[b * STEPS + l]; if (n >= constancy * canTell[b]) { level[b] = ((l + 0.5) / STEPS) * top; break; } }
  }
  return level;
}

/** Overtones compared: a tanpura's flat bridge keeps them ringing far up, so they fade slowly from one to the next. */
const RINGING = Array.from({ length: 16 }, (_, h) => 12 * Math.log2(h + 1)), FADE = 0.9;
/** Where the middle Sa strings may be tuned, from a low male voice to a high female one or a bamboo flute. */
const LOWEST_SA = 45, HIGHEST_SA = 62;

/**
 * How well a tanpura tuned to each pitch class explains what never stops sounding, 0 to 1 with the best at 1. Two of its
 * four strings are middle Sa and one is the Sa below, each with a long row of overtones. The overtones are what tell Sa from
 * Pa: Pa may sound as loud, since it is also the third partial of Sa, but its own partials are not all there. All 1 when
 * nothing is held.
 */
export function tanpuraSa(level: Float32Array, tuningSemis: number): number[] {
  const at = (midi: number) => { const b = bin(midi); return Math.max(level[b - 1] ?? 0, level[b] ?? 0, level[b + 1] ?? 0); };
  const string = (midi: number) => RINGING.reduce((sum, o, h) => sum + at(midi + o) * FADE ** h, 0);
  const fit = new Array<number>(12).fill(0);
  for (let k = 0; k < (HIGHEST_SA - LOWEST_SA) * PER_SEMITONE; k++) {
    const sa = LOWEST_SA + k / PER_SEMITONE, pc = mod(Math.round(sa - tuningSemis), 12);
    fit[pc] = Math.max(fit[pc], string(sa) + 0.5 * string(sa - 12));
  }
  const best = Math.max(...fit);
  return best > 0 ? fit.map((v) => v / best) : fit.fill(1);
}

/** Seconds of music judged at a time, and the share of them a pitch must sound to be called a drone. */
const SECTION = 120, STEADY = 0.7;

/**
 * How the sound divides between a drone, the voice with its overtones, and everything else, in the barest two minutes of
 * the recording. A concert opens with voice and drone alone and only later adds a tabla; a song seldom goes two minutes
 * without its accompaniment. Going section by section also keeps a drone from being lost once the music gets loud.
 * `tune` and `voice` are the melody with and without the accompaniment, both in the pitch units of the peaks.
 */
export function textureOf(peaks: PeakStore, frames: number, tune: Float32Array, voice: Float32Array, tuningSemis: number, fps: number): Texture {
  const sections = Math.max(1, Math.round(frames / (SECTION * fps)));
  let barest: Texture | null = null;
  for (let k = 0; k < sections; k++) {
    const from = Math.floor((k * frames) / sections), to = Math.floor(((k + 1) * frames) / sections), lo = peaks.offsets[from], hi = peaks.offsets[to];
    const part = { offsets: peaks.offsets.slice(from, to + 1).map((o) => o - lo), midi: peaks.midi.subarray(lo, hi), weight: peaks.weight.subarray(lo, hi), count: hi - lo };
    const texture = divide(part, to - from, findDrone(part, to - from, tune.subarray(from, to), STEADY), voice.subarray(from, to), tuningSemis, Math.max(1, Math.round(fps)));
    if (texture && (!barest || texture.accompaniment < barest.accompaniment)) barest = texture;
  }
  return barest ?? { drone: 0, accompaniment: 0, triads: 0 };
}

/** Null when nothing sounds. `second` is the number of frames in one. */
function divide(peaks: PeakStore, frames: number, level: Float32Array, voice: ArrayLike<number>, tuningSemis: number, second: number): Texture | null {
  let all = 0, held = 0, sung = 0;
  const purity: number[] = [], notes = new Float32Array(12);
  for (let f = 0; f < frames; f++) {
    for (let i = peaks.offsets[f]; i < peaks.offsets[f + 1]; i++) {
      const midi = peaks.midi[i], w = peaks.weight[i], constant = Math.min(w, level[bin(midi)] ?? 0);
      all += w; held += constant;
      if (OVERTONES.some((o) => Math.abs(midi - voice[f] - o) < 0.6)) sung += w - constant;
      else if (midi < 84) notes[mod(Math.round(midi - tuningSemis), 12)] += w - constant;
    }
    if ((f + 1) % second === 0 || f === frames - 1) {
      const sum = notes.reduce((a, b) => a + b, 0), top = Array.from(notes).sort((a, b) => b - a);
      if (sum > 0) purity.push((top[0] + top[1] + top[2]) / sum);
      notes.fill(0);
    }
  }
  if (!all) return null;
  return { drone: held / all, accompaniment: Math.max(0, 1 - (held + sung) / all), triads: purity.sort((a, b) => a - b)[purity.length >> 1] ?? 0 };
}

/** The same peaks with the constant level subtracted at every pitch. */
export function removeDrone(peaks: PeakStore, frames: number, level: Float32Array): PeakStore {
  const midi = new Float32Array(peaks.count), weight = new Float32Array(peaks.count), offsets = new Uint32Array(peaks.offsets.length);
  let count = 0;
  for (let f = 0; f < frames; f++) {
    for (let i = peaks.offsets[f]; i < peaks.offsets[f + 1]; i++) {
      const w = peaks.weight[i] - (level[bin(peaks.midi[i])] ?? 0);
      if (w > 0) { midi[count] = peaks.midi[i]; weight[count] = w; count++; }
    }
    offsets[f + 1] = count;
  }
  offsets.fill(count, frames + 1);
  return { midi: midi.subarray(0, count), weight: weight.subarray(0, count), offsets, count };
}
