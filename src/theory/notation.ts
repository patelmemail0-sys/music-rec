/**
 * Notation systems: how a pitch is *named* relative to a tonic (Sa / Do).
 * Pitches never change between systems — only their labels and frame of reference.
 */
import { mod, pcName, pcNameAscii, octaveOf } from './pitch';
import type { MelakartaInfo } from './scales';
import { RI_SEMIS, GA_SEMIS, MA_SEMIS, DA_SEMIS, NI_SEMIS } from './scales';

export type NotationSystem = 'western' | 'solfege' | 'hindustani' | 'carnatic';

export const NOTATION_SYSTEMS: Array<{ id: NotationSystem; label: string; description: string; relative: boolean }> = [
  { id: 'western', label: 'Western (staff / letters)', description: 'Absolute letter names with ♯/♭, staff notation, chord symbols.', relative: false },
  { id: 'solfege', label: 'Solfège (movable Do)', description: 'Do Re Mi… relative to the tonic, with chromatic syllables (Di, Ra, Fi, Te…).', relative: true },
  { id: 'hindustani', label: 'Hindustani sargam (Bhatkhande)', description: 'S r R g G m M P d D n N — komal in lowercase, tivra Ma as M, octave dots.', relative: true },
  { id: 'carnatic', label: 'Carnatic sargam (16 swarasthanas)', description: 'S R1 R2 R3 G1 G2 G3 M1 M2 P D1 D2 D3 N1 N2 N3, labelled by melakarta when known.', relative: true },
];

export interface NotationContext {
  system: NotationSystem;
  /** Pitch class of Sa / Do / 1 (0 = C). */
  tonicPc: number;
  /** MIDI of the reference "middle" tonic; notes in [ref, ref+12) are the middle octave. */
  tonicMidiRef: number;
  preferFlats: boolean;
  /** When set, Carnatic labels follow this melakarta's swarasthanas. */
  melakarta?: MelakartaInfo;
}

export interface NoteLabel {
  /** Compact label, e.g. "C♯", "Re", "r", "G2". */
  text: string;
  /** Long form, e.g. "komal Re", "Mi". */
  long?: string;
  /** Octave relative to the middle octave (−1 lower, 0 middle, +1 upper…). */
  relOctave: number;
  /** Absolute scientific octave. */
  octave: number;
}

const DOT_ABOVE = '̇';
const DOT_BELOW = '̣';

/** Apply Indian octave marks: dots above for upper, below for lower. */
export function octaveMark(text: string, relOctave: number): string {
  if (relOctave === 0 || text.length === 0) return text;
  const mark = relOctave > 0 ? DOT_ABOVE : DOT_BELOW;
  const n = Math.min(Math.abs(relOctave), 2);
  // Attach mark(s) to the first character.
  return text[0] + mark.repeat(n) + text.slice(1);
}

// ---------------------------------------------------------------- Hindustani
export const HINDUSTANI_SHORT = ['S', 'r', 'R', 'g', 'G', 'm', 'M', 'P', 'd', 'D', 'n', 'N'];
export const HINDUSTANI_LONG = ['Sa', 'komal Re', 'Re', 'komal Ga', 'Ga', 'Ma', 'tivra Ma', 'Pa', 'komal Dha', 'Dha', 'komal Ni', 'Ni'];

// ------------------------------------------------------------------ Carnatic
const CARNATIC_DEFAULT = ['S', 'R1', 'R2', 'G2', 'G3', 'M1', 'M2', 'P', 'D1', 'D2', 'N2', 'N3'];
const CARNATIC_LONG_BASE: Record<string, string> = {
  S: 'Shadjam', R1: 'Shuddha Rishabham', R2: 'Chatushruti Rishabham', R3: 'Shatshruti Rishabham',
  G1: 'Shuddha Gandharam', G2: 'Sadharana Gandharam', G3: 'Antara Gandharam',
  M1: 'Shuddha Madhyamam', M2: 'Prati Madhyamam', P: 'Panchamam',
  D1: 'Shuddha Dhaivatam', D2: 'Chatushruti Dhaivatam', D3: 'Shatshruti Dhaivatam',
  N1: 'Shuddha Nishadam', N2: 'Kaisiki Nishadam', N3: 'Kakali Nishadam',
};

/** Carnatic labels for each semitone, honouring a melakarta's choices where applicable. */
export function carnaticLabels(mela?: MelakartaInfo): string[] {
  const labels = [...CARNATIC_DEFAULT];
  if (!mela) return labels;
  labels[RI_SEMIS[mela.ri]] = `R${mela.ri}`;
  labels[GA_SEMIS[mela.ga]] = `G${mela.ga}`;
  labels[MA_SEMIS[mela.ma]] = `M${mela.ma}`;
  labels[DA_SEMIS[mela.da]] = `D${mela.da}`;
  labels[NI_SEMIS[mela.ni]] = `N${mela.ni}`;
  return labels;
}

// ------------------------------------------------------------------- Solfège
const SOLFEGE_SHARP = ['Do', 'Di', 'Re', 'Ri', 'Mi', 'Fa', 'Fi', 'Sol', 'Si', 'La', 'Li', 'Ti'];
const SOLFEGE_FLAT = ['Do', 'Ra', 'Re', 'Me', 'Mi', 'Fa', 'Se', 'Sol', 'Le', 'La', 'Te', 'Ti'];

// -------------------------------------------------------------------- Label
export function labelNote(midi: number, ctx: NotationContext): NoteLabel {
  const m = Math.round(midi);
  const octave = octaveOf(m);
  const relSemi = mod(m - ctx.tonicPc, 12);
  const relOctave = Math.floor((m - ctx.tonicMidiRef) / 12);

  switch (ctx.system) {
    case 'western':
      return { text: pcName(m, ctx.preferFlats), long: pcName(m, ctx.preferFlats) + octave, relOctave, octave };
    case 'solfege': {
      const syl = (ctx.preferFlats ? SOLFEGE_FLAT : SOLFEGE_SHARP)[relSemi];
      return { text: syl, long: syl, relOctave, octave };
    }
    case 'hindustani':
      return { text: octaveMark(HINDUSTANI_SHORT[relSemi], relOctave), long: HINDUSTANI_LONG[relSemi], relOctave, octave };
    case 'carnatic': {
      const label = carnaticLabels(ctx.melakarta)[relSemi];
      return { text: octaveMark(label, relOctave), long: CARNATIC_LONG_BASE[label], relOctave, octave };
    }
  }
}

/** Label for a chord root in the given system (no octave marks). */
export function labelPitchClass(pc: number, ctx: NotationContext): string {
  const midi = ctx.tonicMidiRef + mod(pc - ctx.tonicPc, 12);
  return labelNote(midi, ctx).text;
}

export function asciiNoteName(midi: number, flats: boolean): string {
  return pcNameAscii(Math.round(midi), flats) + octaveOf(midi);
}
