/** Core pitch helpers shared by analysis and notation code. */

export const A4 = 440;

export const PC_NAMES_SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
export const PC_NAMES_FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] as const;
export const PC_NAMES_ASCII_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const PC_NAMES_ASCII_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

/** Pitch classes whose names are natural (white keys). */
export const NATURAL_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);

export const mod = (n: number, m: number): number => ((n % m) + m) % m;

export function freqToMidi(freq: number, a4 = A4): number {
  return 69 + 12 * Math.log2(freq / a4);
}

export function midiToFreq(midi: number, a4 = A4): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function pitchClass(midi: number): number {
  return mod(Math.round(midi), 12);
}

/** Scientific octave number (C4 = 60). */
export function octaveOf(midi: number): number {
  return Math.floor(Math.round(midi) / 12) - 1;
}

export function pcName(pc: number, flats = false): string {
  return (flats ? PC_NAMES_FLAT : PC_NAMES_SHARP)[mod(pc, 12)];
}

export function pcNameAscii(pc: number, flats = false): string {
  return (flats ? PC_NAMES_ASCII_FLAT : PC_NAMES_ASCII_SHARP)[mod(pc, 12)];
}

export function midiToName(midi: number, flats = false, withOctave = true): string {
  const m = Math.round(midi);
  return pcName(m, flats) + (withOctave ? String(octaveOf(m)) : '');
}

export function centsBetween(fromHz: number, toHz: number): number {
  return 1200 * Math.log2(toHz / fromHz);
}

/** Cents of `freq` relative to C (any octave), in [0, 1200). */
export function centsFromC(freq: number, a4 = A4): number {
  const midi = freqToMidi(freq, a4);
  return mod(midi * 100, 1200);
}

/** Keys that are conventionally spelled with flats. */
export function keyPrefersFlats(tonicPc: number, mode: 'major' | 'minor' = 'major'): boolean {
  const majorFlats = new Set([5, 10, 3, 8, 1, 6]);
  const minorFlats = new Set([2, 7, 0, 5, 10, 3]);
  return (mode === 'major' ? majorFlats : minorFlats).has(mod(tonicPc, 12));
}

export function formatCents(cents: number): string {
  const r = Math.round(cents);
  return r === 0 ? '±0¢' : `${r > 0 ? '+' : '−'}${Math.abs(r)}¢`;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
