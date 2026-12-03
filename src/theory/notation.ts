/**
 * Notation systems: how a pitch is *named* relative to a tonic (Sa / Do / 1 / Rast).
 * Pitches never change between systems — only their labels and frame of reference.
 */
import { mod, pcName, pcNameAscii, NATURAL_PCS, octaveOf } from './pitch';
import type { MelakartaInfo } from './scales';
import { RI_SEMIS, GA_SEMIS, MA_SEMIS, DA_SEMIS, NI_SEMIS } from './scales';

export type NotationSystem = 'western' | 'solfege' | 'hindustani' | 'carnatic' | 'arabic' | 'jianpu';

export const NOTATION_SYSTEMS: Array<{ id: NotationSystem; label: string; description: string; relative: boolean }> = [
  { id: 'western', label: 'Western (staff / letters)', description: 'Absolute letter names with ♯/♭, staff notation, chord symbols.', relative: false },
  { id: 'solfege', label: 'Solfège (movable Do)', description: 'Do Re Mi… relative to the tonic, with chromatic syllables (Di, Ra, Fi, Te…).', relative: true },
  { id: 'hindustani', label: 'Hindustani sargam (Bhatkhande)', description: 'S r R g G m M P d D n N — komal in lowercase, tivra Ma as M, octave dots.', relative: true },
  { id: 'carnatic', label: 'Carnatic sargam (16 swarasthanas)', description: 'S R1 R2 R3 G1 G2 G3 M1 M2 P D1 D2 D3 N1 N2 N3, labelled by melakarta when known.', relative: true },
  { id: 'arabic', label: 'Arabic (quarter-tone names)', description: 'Rast, Dukah, Sikah… with half-flat (𝄳) and half-sharp (𝄲) accidentals to the nearest quarter tone.', relative: false },
  { id: 'jianpu', label: 'Jianpu 简谱 (numbered)', description: 'Numbers 1–7 relative to the tonic with ♯/♭ and octave dots.', relative: true },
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
  /** Compact label, e.g. "C♯", "Re", "r", "G2", "E𝄳", "♭3". */
  text: string;
  /** Long form, e.g. "komal Re", "Sikah", "Mi". */
  long?: string;
  /** Octave relative to the middle octave (−1 lower, 0 middle, +1 upper…). */
  relOctave: number;
  /** Absolute scientific octave. */
  octave: number;
  /** Cents offset shown for microtonal systems (nearest quarter tone). */
  quarterToneCents?: number;
}

const DOT_ABOVE = '̇';
const DOT_BELOW = '̣';

/** Apply Indian/jianpu octave marks: dots above for upper, below for lower. */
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

// -------------------------------------------------------------------- Jianpu
const JIANPU_SHARP = ['1', '♯1', '2', '♯2', '3', '4', '♯4', '5', '♯5', '6', '♯6', '7'];
const JIANPU_FLAT = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];

// -------------------------------------------------------------------- Arabic
/** Traditional Arabic pitch names (fixed, Rast = C), keyed by cents above C4-relative C in [−600, 1800). */
export const ARABIC_NAMES: Record<number, string> = {
  [-500]: 'Yakah', [-300]: 'Ushayran', [-200]: 'Ajam Ushayran', [-150]: 'Iraq', [-100]: 'Kawasht',
  0: 'Rast', 100: 'Zirkulah', 200: 'Dukah', 300: 'Kurd', 350: 'Sikah', 400: 'Busalik', 500: 'Jaharkah',
  600: 'Hijaz', 700: 'Nawa', 800: 'Hisar', 900: 'Husayni', 1000: 'Ajam', 1050: 'Awj', 1100: 'Mahur',
  1200: 'Kardan', 1300: 'Shahnaz', 1400: 'Muhayyar', 1500: 'Sunbulah', 1550: 'Buzurk', 1700: 'Mahuran',
};

const HALF_FLAT = '𝄳';
const HALF_SHARP = '𝄲';

/** Arabic label from a pitch in quarter-tone steps above C (q = 2 per semitone). */
export function arabicLabelFromQuarterSteps(qAbsolute: number, preferFlats: boolean): { text: string; long?: string; offset: number } {
  const qpc = mod(qAbsolute, 24); // quarter-steps within the octave
  const centsInOctave = qpc * 50;
  let text: string;
  let offset = 0; // cents of the quarter-tone accidental relative to the named letter
  if (qpc % 2 === 0) {
    text = pcName(qpc / 2, preferFlats);
  } else {
    const upper = mod((qpc + 1) / 2, 12);
    const lower = mod((qpc - 1) / 2, 12);
    if (NATURAL_PCS.has(upper)) { text = pcName(upper, preferFlats) + HALF_FLAT; offset = -50; }
    else if (NATURAL_PCS.has(lower)) { text = pcName(lower, preferFlats) + HALF_SHARP; offset = 50; }
    else { text = pcName(upper, preferFlats) + HALF_FLAT; offset = -50; }
  }
  const name = ARABIC_NAMES[centsInOctave] ?? ARABIC_NAMES[centsInOctave + 1200] ?? undefined;
  return { text, long: name, offset };
}

// -------------------------------------------------------------------- Label
export function labelNote(midi: number, cents: number, ctx: NotationContext): NoteLabel {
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
    case 'jianpu': {
      const label = (ctx.preferFlats ? JIANPU_FLAT : JIANPU_SHARP)[relSemi];
      return { text: octaveMark(label, relOctave), long: label, relOctave, octave };
    }
    case 'arabic': {
      // Nearest quarter tone of the measured pitch.
      const q = Math.round((m * 100 + cents) / 50);
      const { text, long, offset } = arabicLabelFromQuarterSteps(q, ctx.preferFlats);
      return { text, long, relOctave, octave, quarterToneCents: offset };
    }
  }
}

/** Label for a chord root in the given system (no octave marks). */
export function labelPitchClass(pc: number, ctx: NotationContext): string {
  const midi = ctx.tonicMidiRef + mod(pc - ctx.tonicPc, 12);
  return labelNote(midi, 0, { ...ctx }).text;
}

export function asciiNoteName(midi: number, flats: boolean): string {
  return pcNameAscii(Math.round(midi), flats) + octaveOf(midi);
}
