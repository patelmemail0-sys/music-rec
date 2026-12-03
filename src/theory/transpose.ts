import { mod } from './pitch';
import type { KeyEstimate } from './key';
import { keyName } from './key';
import { keyPrefersFlats } from './pitch';

export function transposeMidi(midi: number, semitones: number): number {
  return midi + semitones;
}

export function transposeKey(k: Pick<KeyEstimate, 'tonicPc' | 'mode'>, semitones: number): Pick<KeyEstimate, 'tonicPc' | 'mode' | 'name' | 'preferFlats'> {
  const tonicPc = mod(k.tonicPc + semitones, 12);
  return { tonicPc, mode: k.mode, name: keyName(tonicPc, k.mode), preferFlats: keyPrefersFlats(tonicPc, k.mode) };
}

/** Position on the circle of fifths (0 = C, 1 = G, 2 = D, …, 11 = F). */
export function fifthsIndex(pc: number): number {
  return mod(pc * 7, 12);
}

export function semitoneIntervalName(semis: number): string {
  const names = ['unison', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone', 'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th', 'octave'];
  const a = Math.abs(semis);
  const base = names[a % 12] ?? 'unison';
  const oct = Math.floor(a / 12);
  const label = a === 12 ? 'octave' : oct > 0 ? `${oct} octave${oct > 1 ? 's' : ''} + ${base}` : base;
  return semis === 0 ? 'no change' : `${semis > 0 ? 'up' : 'down'} ${a} semitone${a === 1 ? '' : 's'} (${label})`;
}
