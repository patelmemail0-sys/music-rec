/**
 * Melody as a singer would name it: steady notes relative to Sa, with the glides (meend) between them kept apart.
 * segmentNotes() in notes.ts serves the staff; this one ignores pitches that are only passed through, because in
 * raga music a slide from Pa to Ga is not a scale run.
 */
import type { PitchCurve } from './types';
import { medianFilter } from './filters';

export interface SwaraNote {
  start: number;
  end: number;
  /** Semitones above middle Sa (negative = lower octave). */
  semi: number;
  /** Seconds actually spent on the pitch. */
  steady: number;
  /** Reached from the previous note by an unbroken slide. */
  glide: boolean;
  /** Silence before this note, in seconds. */
  rest: number;
}

export interface SwaraOptions {
  /** Shortest time on pitch that counts as a note, seconds. */
  minSteady?: number;
  /** How far from the note centre still counts as on pitch, semitones. */
  tolerance?: number;
}

/** Distance at which the melody is taken to have left a note: past the midpoint, so vibrato does not flicker. */
const LEAVE = 0.62;
/** Pitch travel across 140 ms that still counts as standing still. Slower slides are read as passing, vibrato is not. */
const STILL = 0.5;
const STILL_SECONDS = 0.07;
/** Unbroken travel between two notes longer than this is a glide (the stillness check alone trims 140 ms off a clean step). */
const GLIDE_SECONDS = 2 * STILL_SECONDS + 0.09;
/** The same note again after less than this is one note. */
const JOIN_SECONDS = 0.12;

export function segmentSwaras(curve: PitchCurve, saMidi: number, opts: SwaraOptions = {}): SwaraNote[] {
  const minSteady = opts.minSteady ?? 0.07, tolerance = opts.tolerance ?? 0.38;
  const { times } = curve;
  const midi = medianFilter(curve.midi, 5);
  const n = midi.length;
  if (n < 2) return [];
  const dt = (times[n - 1] - times[0]) / (n - 1);
  const notes: SwaraNote[] = [];
  let semi = NaN, first = -1, last = -1, on = 0, gapSinceNote = false;

  const close = () => {
    if (first >= 0 && on * dt >= minSteady) {
      const start = times[first] - dt / 2, end = times[last] + dt / 2, prev = notes[notes.length - 1];
      const rest = prev ? start - prev.end : 0;
      if (prev && prev.semi === semi && rest < JOIN_SECONDS) { prev.end = end; prev.steady += on * dt; }
      else notes.push({ start, end, semi, steady: on * dt, glide: Boolean(prev) && !gapSinceNote && rest >= GLIDE_SECONDS, rest: gapSinceNote ? rest : 0 });
      gapSinceNote = false;
    }
    semi = NaN; first = last = -1; on = 0;
  };

  const reach = Math.max(1, Math.round(STILL_SECONDS / dt));
  const still = (i: number) => {
    const a = midi[Math.max(0, i - reach)], b = midi[Math.min(n - 1, i + reach)];
    return Number.isNaN(a) || Number.isNaN(b) || Math.abs(b - a) < STILL;
  };

  let silent = 0;
  for (let i = 0; i < n; i++) {
    const v = midi[i] - saMidi;
    if (Number.isNaN(v)) {
      // A dropped frame or two inside a note is a tracking glitch, not a breath.
      if (++silent * dt > 0.06) { close(); gapSinceNote = true; }
      continue;
    }
    silent = 0;
    if (Number.isNaN(semi) || Math.abs(v - semi) > LEAVE) { close(); semi = Math.round(v); }
    if (Math.abs(v - semi) <= tolerance && still(i)) { if (first < 0) first = i; last = i; on++; }
  }
  close();
  return notes;
}
