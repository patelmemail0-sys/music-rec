/** Chord vocabulary, template matching and roman-numeral analysis. */
import { mod, pcName } from './pitch';
import type { Mode } from './key';

export type ChordQuality = 'maj' | 'min' | 'dim' | 'aug' | 'dom7' | 'min7' | 'maj7' | 'sus4' | 'sus2';

export interface ChordTemplate {
  quality: ChordQuality;
  intervals: number[];
  suffix: string;
  /** Small bias so richer chords only win with real evidence. */
  bias: number;
}

export const CHORD_TEMPLATES: ChordTemplate[] = [
  { quality: 'maj', intervals: [0, 4, 7], suffix: '', bias: 0 },
  { quality: 'min', intervals: [0, 3, 7], suffix: 'm', bias: 0 },
  { quality: 'dim', intervals: [0, 3, 6], suffix: 'dim', bias: -0.02 },
  { quality: 'aug', intervals: [0, 4, 8], suffix: 'aug', bias: -0.03 },
  { quality: 'dom7', intervals: [0, 4, 7, 10], suffix: '7', bias: -0.04 },
  { quality: 'min7', intervals: [0, 3, 7, 10], suffix: 'm7', bias: -0.04 },
  { quality: 'maj7', intervals: [0, 4, 7, 11], suffix: 'maj7', bias: -0.045 },
  { quality: 'sus4', intervals: [0, 5, 7], suffix: 'sus4', bias: -0.06 },
  { quality: 'sus2', intervals: [0, 2, 7], suffix: 'sus2', bias: -0.06 },
];

export interface Chord {
  rootPc: number;
  quality: ChordQuality;
}

export interface ChordSegment extends Chord {
  start: number;
  end: number;
  /** Mean template similarity over the segment, 0–1. */
  confidence: number;
}

export const NO_CHORD_ROOT = -1;

/** Build the 12-dim unit template vector for a chord. */
export function chordVector(rootPc: number, t: ChordTemplate): number[] {
  const v = new Array<number>(12).fill(0);
  t.intervals.forEach((iv, i) => { v[mod(rootPc + iv, 12)] = i === 0 ? 1 : 0.85; });
  const norm = Math.hypot(...v);
  return v.map((x) => x / norm);
}

const TEMPLATE_BANK: Array<{ rootPc: number; t: ChordTemplate; v: number[] }> = [];
for (let r = 0; r < 12; r++) for (const t of CHORD_TEMPLATES) TEMPLATE_BANK.push({ rootPc: r, t, v: chordVector(r, t) });

/** Best-matching chord for a chroma frame (cosine similarity). */
export function matchChord(chroma12: ArrayLike<number>): { chord: Chord; score: number } {
  let norm = 0;
  for (let i = 0; i < 12; i++) norm += chroma12[i] * chroma12[i];
  norm = Math.sqrt(norm);
  if (norm < 1e-9) return { chord: { rootPc: NO_CHORD_ROOT, quality: 'maj' }, score: 0 };
  let best = { rootPc: 0, quality: 'maj' as ChordQuality }, bestScore = -1;
  for (const { rootPc, t, v } of TEMPLATE_BANK) {
    let dot = 0;
    for (let i = 0; i < 12; i++) dot += chroma12[i] * v[i];
    const s = dot / norm + t.bias;
    if (s > bestScore) { bestScore = s; best = { rootPc, quality: t.quality }; }
  }
  return { chord: best, score: bestScore };
}

export function chordSuffix(q: ChordQuality): string {
  return CHORD_TEMPLATES.find((t) => t.quality === q)?.suffix ?? '';
}

export function chordName(c: Chord, flats: boolean): string {
  if (c.rootPc === NO_CHORD_ROOT) return 'N.C.';
  return pcName(c.rootPc, flats) + chordSuffix(c.quality);
}

export function chordPitchClasses(c: Chord): number[] {
  const t = CHORD_TEMPLATES.find((x) => x.quality === c.quality)!;
  return t.intervals.map((iv) => mod(c.rootPc + iv, 12));
}

const DEGREE_NAMES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const MAJOR_DEGREE_SEMIS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_DEGREE_SEMIS = [0, 2, 3, 5, 7, 8, 10];

/** Roman numeral of a chord relative to a key (♭/♯ for non-diatonic roots). */
export function romanNumeral(c: Chord, tonicPc: number, mode: Mode): string {
  if (c.rootPc === NO_CHORD_ROOT) return '—';
  const rel = mod(c.rootPc - tonicPc, 12);
  const scale = mode === 'major' ? MAJOR_DEGREE_SEMIS : MINOR_DEGREE_SEMIS;
  let idx = scale.indexOf(rel);
  let prefix = '';
  if (idx === -1) {
    // Non-diatonic: use the degree a semitone above with ♭ (common practice), except for raised 4/7.
    const above = scale.indexOf(mod(rel + 1, 12));
    const below = scale.indexOf(mod(rel - 1, 12));
    if (above !== -1 && !(mode === 'minor' && rel === 11)) { idx = above; prefix = '♭'; }
    else if (below !== -1) { idx = below; prefix = '♯'; }
    else { idx = 0; }
  }
  let numeral = DEGREE_NAMES[idx];
  const minorish = c.quality === 'min' || c.quality === 'min7' || c.quality === 'dim';
  if (minorish) numeral = numeral.toLowerCase();
  let suffix = '';
  switch (c.quality) {
    case 'dim': suffix = '°'; break;
    case 'aug': suffix = '+'; break;
    case 'dom7': suffix = '7'; break;
    case 'min7': suffix = '7'; break;
    case 'maj7': suffix = 'Δ7'; break;
    case 'sus4': suffix = 'sus4'; break;
    case 'sus2': suffix = 'sus2'; break;
  }
  return prefix + numeral + suffix;
}

/** Diatonic function name used in the harmonic-fit summary. */
export function chordFunction(c: Chord, tonicPc: number, mode: Mode): string {
  const rel = mod(c.rootPc - tonicPc, 12);
  if (c.rootPc === NO_CHORD_ROOT) return 'none';
  if (rel === 0) return 'tonic';
  if (rel === 7) return 'dominant';
  if (rel === 5) return 'subdominant';
  if (mode === 'major' && (rel === 9 || rel === 2)) return rel === 9 ? 'relative minor' : 'supertonic';
  if (mode === 'minor' && (rel === 3 || rel === 10 || rel === 8)) return 'modal (natural minor)';
  if (rel === 4 || rel === 11) return 'mediant / leading';
  return 'chromatic';
}
