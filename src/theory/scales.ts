/**
 * Scale library across traditions. Degrees are in cents above the tonic, the
 * unit the analyzer's quarter-tone chroma is fitted in.
 */
import { mod } from './pitch';

export type Tradition = 'western' | 'hindustani' | 'carnatic';

export const TRADITION_LABEL: Record<Tradition, string> = {
  western: 'Western',
  hindustani: 'Hindustani',
  carnatic: 'Carnatic',
};

export interface ScaleDef {
  id: string;
  name: string;
  tradition: Tradition;
  /** Cents above the tonic, ascending, each in [0, 1200). */
  degrees: number[];
  aliases?: string[];
  note?: string;
  /** Carnatic melakarta number if this scale is one (or a thaat equivalent). */
  melakarta?: number;
}

const st = (...semis: number[]): number[] => semis.map((s) => s * 100);

// ---------------------------------------------------------------- Western
export const WESTERN_SCALES: ScaleDef[] = [
  { id: 'w-major', name: 'Major (Ionian)', tradition: 'western', degrees: st(0, 2, 4, 5, 7, 9, 11), melakarta: 29 },
  { id: 'w-nat-minor', name: 'Natural minor (Aeolian)', tradition: 'western', degrees: st(0, 2, 3, 5, 7, 8, 10), melakarta: 20 },
  { id: 'w-harm-minor', name: 'Harmonic minor', tradition: 'western', degrees: st(0, 2, 3, 5, 7, 8, 11), melakarta: 21 },
  { id: 'w-mel-minor', name: 'Melodic minor (ascending)', tradition: 'western', degrees: st(0, 2, 3, 5, 7, 9, 11), melakarta: 23 },
  { id: 'w-dorian', name: 'Dorian', tradition: 'western', degrees: st(0, 2, 3, 5, 7, 9, 10), melakarta: 22 },
  { id: 'w-phrygian', name: 'Phrygian', tradition: 'western', degrees: st(0, 1, 3, 5, 7, 8, 10), melakarta: 8 },
  { id: 'w-lydian', name: 'Lydian', tradition: 'western', degrees: st(0, 2, 4, 6, 7, 9, 11), melakarta: 65 },
  { id: 'w-mixolydian', name: 'Mixolydian', tradition: 'western', degrees: st(0, 2, 4, 5, 7, 9, 10), melakarta: 28 },
  { id: 'w-locrian', name: 'Locrian', tradition: 'western', degrees: st(0, 1, 3, 5, 6, 8, 10) },
  { id: 'w-maj-pent', name: 'Major pentatonic', tradition: 'western', degrees: st(0, 2, 4, 7, 9) },
  { id: 'w-min-pent', name: 'Minor pentatonic', tradition: 'western', degrees: st(0, 3, 5, 7, 10) },
  { id: 'w-blues', name: 'Blues (hexatonic)', tradition: 'western', degrees: st(0, 3, 5, 6, 7, 10) },
  { id: 'w-whole', name: 'Whole tone', tradition: 'western', degrees: st(0, 2, 4, 6, 8, 10) },
  { id: 'w-dim', name: 'Diminished (whole–half)', tradition: 'western', degrees: st(0, 2, 3, 5, 6, 8, 9, 11) },
  { id: 'w-dbl-harm', name: 'Double harmonic major', tradition: 'western', degrees: st(0, 1, 4, 5, 7, 8, 11), melakarta: 15 },
  { id: 'w-hung-minor', name: 'Hungarian minor', tradition: 'western', degrees: st(0, 2, 3, 6, 7, 8, 11), melakarta: 57 },
  { id: 'w-phryg-dom', name: 'Phrygian dominant', tradition: 'western', degrees: st(0, 1, 4, 5, 7, 8, 10) },
];

// ------------------------------------------------------------- Hindustani
export const HINDUSTANI_SCALES: ScaleDef[] = [
  { id: 'h-bilawal', name: 'Bilawal thaat', tradition: 'hindustani', degrees: st(0, 2, 4, 5, 7, 9, 11), melakarta: 29, aliases: ['Alhaiya Bilawal', 'Deshkar (pent.)'] },
  { id: 'h-kalyan', name: 'Kalyan thaat (Yaman)', tradition: 'hindustani', degrees: st(0, 2, 4, 6, 7, 9, 11), melakarta: 65, aliases: ['Yaman', 'Shuddha Kalyan'] },
  { id: 'h-khamaj', name: 'Khamaj thaat', tradition: 'hindustani', degrees: st(0, 2, 4, 5, 7, 9, 10), melakarta: 28, aliases: ['Khamaj', 'Des', 'Jhinjhoti', 'Tilak Kamod'] },
  { id: 'h-kafi', name: 'Kafi thaat', tradition: 'hindustani', degrees: st(0, 2, 3, 5, 7, 9, 10), melakarta: 22, aliases: ['Kafi', 'Bageshree', 'Bhimpalasi', 'Pilu'] },
  { id: 'h-asavari', name: 'Asavari thaat', tradition: 'hindustani', degrees: st(0, 2, 3, 5, 7, 8, 10), melakarta: 20, aliases: ['Asavari', 'Darbari Kanada', 'Jaunpuri', 'Adana'] },
  { id: 'h-bhairavi', name: 'Bhairavi thaat', tradition: 'hindustani', degrees: st(0, 1, 3, 5, 7, 8, 10), melakarta: 8, aliases: ['Bhairavi', 'Bilaskhani Todi'] },
  { id: 'h-bhairav', name: 'Bhairav thaat', tradition: 'hindustani', degrees: st(0, 1, 4, 5, 7, 8, 11), melakarta: 15, aliases: ['Bhairav', 'Ahir Bhairav (var.)', 'Kalingada'] },
  { id: 'h-marwa', name: 'Marwa thaat', tradition: 'hindustani', degrees: st(0, 1, 4, 6, 9, 11), aliases: ['Marwa', 'Puriya', 'Sohini'], note: 'Pa is omitted' },
  { id: 'h-poorvi', name: 'Poorvi thaat', tradition: 'hindustani', degrees: st(0, 1, 4, 6, 7, 8, 11), melakarta: 51, aliases: ['Poorvi', 'Puriya Dhanashree', 'Shree'] },
  { id: 'h-todi', name: 'Todi thaat', tradition: 'hindustani', degrees: st(0, 1, 3, 6, 7, 8, 11), melakarta: 45, aliases: ['Miyan ki Todi', 'Multani', 'Gujari Todi'] },
  { id: 'h-bhupali', name: 'Bhupali (raga)', tradition: 'hindustani', degrees: st(0, 2, 4, 7, 9), aliases: ['Bhoop', 'Deshkar'] },
  { id: 'h-durga', name: 'Durga (raga)', tradition: 'hindustani', degrees: st(0, 2, 5, 7, 9) },
  { id: 'h-malkauns', name: 'Malkauns (raga)', tradition: 'hindustani', degrees: st(0, 3, 5, 8, 10) },
  { id: 'h-dhani', name: 'Dhani (raga)', tradition: 'hindustani', degrees: st(0, 3, 5, 7, 10) },
  { id: 'h-hansadhwani', name: 'Hansadhwani (raga)', tradition: 'hindustani', degrees: st(0, 2, 4, 7, 11) },
  { id: 'h-bairagi', name: 'Bairagi (raga)', tradition: 'hindustani', degrees: st(0, 1, 5, 7, 10) },
  { id: 'h-megh', name: 'Megh / Madhmad Sarang (raga)', tradition: 'hindustani', degrees: st(0, 2, 5, 7, 10) },
  { id: 'h-shivranjani', name: 'Shivranjani (raga)', tradition: 'hindustani', degrees: st(0, 2, 3, 7, 9) },
  { id: 'h-charukeshi', name: 'Charukeshi (raga)', tradition: 'hindustani', degrees: st(0, 2, 4, 5, 7, 8, 10), melakarta: 26 },
  { id: 'h-kirwani', name: 'Kirwani (raga)', tradition: 'hindustani', degrees: st(0, 2, 3, 5, 7, 8, 11), melakarta: 21 },
  { id: 'h-patdeep', name: 'Patdeep (raga)', tradition: 'hindustani', degrees: st(0, 2, 3, 5, 7, 9, 11), melakarta: 23 },
  { id: 'h-madhuvanti', name: 'Madhuvanti (raga)', tradition: 'hindustani', degrees: st(0, 2, 3, 6, 7, 9, 11), melakarta: 59 },
];

// --------------------------------------------------------------- Carnatic
export const MELAKARTA_NAMES: string[] = [
  'Kanakangi', 'Ratnangi', 'Ganamurti', 'Vanaspati', 'Manavati', 'Tanarupi',
  'Senavati', 'Hanumatodi', 'Dhenuka', 'Natakapriya', 'Kokilapriya', 'Rupavati',
  'Gayakapriya', 'Vakulabharanam', 'Mayamalavagowla', 'Chakravakam', 'Suryakantam', 'Hatakambari',
  'Jhankaradhvani', 'Natabhairavi', 'Keeravani', 'Kharaharapriya', 'Gourimanohari', 'Varunapriya',
  'Mararanjani', 'Charukesi', 'Sarasangi', 'Harikambhoji', 'Dheerasankarabharanam', 'Naganandini',
  'Yagapriya', 'Ragavardhini', 'Gangeyabhushani', 'Vagadheeswari', 'Shulini', 'Chalanata',
  'Salagam', 'Jalarnavam', 'Jhalavarali', 'Navaneetam', 'Pavani', 'Raghupriya',
  'Gavambodhi', 'Bhavapriya', 'Shubhapantuvarali', 'Shadvidhamargini', 'Suvarnangi', 'Divyamani',
  'Dhavalambari', 'Namanarayani', 'Kamavardhini', 'Ramapriya', 'Gamanashrama', 'Vishwambari',
  'Shyamalangi', 'Shanmukhapriya', 'Simhendramadhyamam', 'Hemavati', 'Dharmavati', 'Neetimati',
  'Kantamani', 'Rishabhapriya', 'Latangi', 'Vachaspati', 'Mechakalyani', 'Chitrambari',
  'Sucharitra', 'Jyotiswarupini', 'Dhatuvardhini', 'Nasikabhushani', 'Kosalam', 'Rasikapriya',
];

export const CHAKRA_NAMES = ['Indu', 'Netra', 'Agni', 'Veda', 'Bana', 'Rutu', 'Rishi', 'Vasu', 'Brahma', 'Disi', 'Rudra', 'Aditya'];

export interface MelakartaInfo {
  number: number;
  name: string;
  chakra: string;
  ri: 1 | 2 | 3;
  ga: 1 | 2 | 3;
  ma: 1 | 2;
  da: 1 | 2 | 3;
  ni: 1 | 2 | 3;
  /** Semitone offsets from Sa for S R G M P D N. */
  semitones: number[];
}

const RI_GA_PAIRS: Array<[1 | 2 | 3, 1 | 2 | 3]> = [[1, 1], [1, 2], [1, 3], [2, 2], [2, 3], [3, 3]];
const DA_NI_PAIRS = RI_GA_PAIRS;

export const RI_SEMIS = { 1: 1, 2: 2, 3: 3 } as const;
export const GA_SEMIS = { 1: 2, 2: 3, 3: 4 } as const;
export const MA_SEMIS = { 1: 5, 2: 6 } as const;
export const DA_SEMIS = { 1: 8, 2: 9, 3: 10 } as const;
export const NI_SEMIS = { 1: 9, 2: 10, 3: 11 } as const;

export function melakarta(n: number): MelakartaInfo {
  if (n < 1 || n > 72) throw new Error(`melakarta number out of range: ${n}`);
  const ma: 1 | 2 = n <= 36 ? 1 : 2;
  const k = (n - 1) % 36;
  const chakraIdx = Math.floor(k / 6);
  const [ri, ga] = RI_GA_PAIRS[chakraIdx];
  const [da, ni] = DA_NI_PAIRS[k % 6];
  return {
    number: n,
    name: MELAKARTA_NAMES[n - 1],
    chakra: CHAKRA_NAMES[Math.floor((n - 1) / 6)],
    ri, ga, ma, da, ni,
    semitones: [0, RI_SEMIS[ri], GA_SEMIS[ga], MA_SEMIS[ma], 7, DA_SEMIS[da], NI_SEMIS[ni]],
  };
}

export const MELAKARTAS: MelakartaInfo[] = Array.from({ length: 72 }, (_, i) => melakarta(i + 1));

const MELAKARTA_ALIASES: Record<number, string[]> = {
  8: ['Todi'], 15: ['Mayamalavagowla'], 20: ['Natabhairavi'], 22: ['Kharaharapriya'],
  28: ['Harikambhoji'], 29: ['Shankarabharanam'], 51: ['Pantuvarali'], 65: ['Kalyani'],
};

export const CARNATIC_MELAKARTA_SCALES: ScaleDef[] = MELAKARTAS.map((m) => ({
  id: `c-mela-${m.number}`,
  name: `${m.name} (Mela ${m.number})`,
  tradition: 'carnatic',
  degrees: m.semitones.map((s) => s * 100),
  melakarta: m.number,
  aliases: MELAKARTA_ALIASES[m.number],
}));

export const CARNATIC_JANYA_SCALES: ScaleDef[] = [
  { id: 'c-mohanam', name: 'Mohanam (janya)', tradition: 'carnatic', degrees: st(0, 2, 4, 7, 9) },
  { id: 'c-hamsadhwani', name: 'Hamsadhwani (janya)', tradition: 'carnatic', degrees: st(0, 2, 4, 7, 11) },
  { id: 'c-hindolam', name: 'Hindolam (janya)', tradition: 'carnatic', degrees: st(0, 3, 5, 8, 10) },
  { id: 'c-abhogi', name: 'Abhogi (janya)', tradition: 'carnatic', degrees: st(0, 2, 3, 5, 9) },
  { id: 'c-shuddha-saveri', name: 'Shuddha Saveri (janya)', tradition: 'carnatic', degrees: st(0, 2, 5, 7, 9) },
  { id: 'c-madhyamavati', name: 'Madhyamavati (janya)', tradition: 'carnatic', degrees: st(0, 2, 5, 7, 10) },
  { id: 'c-shuddha-dhanyasi', name: 'Shuddha Dhanyasi (janya)', tradition: 'carnatic', degrees: st(0, 3, 5, 7, 10) },
  { id: 'c-revati', name: 'Revati (janya)', tradition: 'carnatic', degrees: st(0, 1, 5, 7, 10) },
  { id: 'c-arabhi', name: 'Arabhi (janya, aroha)', tradition: 'carnatic', degrees: st(0, 2, 5, 7, 9) },
  { id: 'c-sriranjani', name: 'Sriranjani (janya)', tradition: 'carnatic', degrees: st(0, 2, 3, 5, 9, 10) },
  { id: 'c-kambhoji', name: 'Kambhoji (janya)', tradition: 'carnatic', degrees: st(0, 2, 4, 5, 7, 9, 10, 11), note: 'Uses both N2 and N3' },
  { id: 'c-bilahari', name: 'Bilahari (janya)', tradition: 'carnatic', degrees: st(0, 2, 4, 5, 7, 9, 11) },
];

export const CARNATIC_SCALES: ScaleDef[] = [...CARNATIC_MELAKARTA_SCALES, ...CARNATIC_JANYA_SCALES];

export const ALL_SCALES: ScaleDef[] = [
  ...WESTERN_SCALES,
  ...HINDUSTANI_SCALES,
  ...CARNATIC_SCALES,
];

export const SCALES_BY_TRADITION: Record<Tradition, ScaleDef[]> = {
  western: WESTERN_SCALES,
  hindustani: HINDUSTANI_SCALES,
  carnatic: CARNATIC_SCALES,
};

export function scaleById(id: string): ScaleDef | undefined {
  return ALL_SCALES.find((s) => s.id === id);
}

/** Pitch set key for grouping equivalent scales (cents rounded to 50). */
export function pitchSetKey(degrees: number[]): string {
  return degrees.map((d) => Math.round(mod(d, 1200) / 50) * 50).sort((a, b) => a - b).join(',');
}

/** Does the scale contain only 12-TET degrees? */
export function isTwelveTet(scale: ScaleDef): boolean {
  return scale.degrees.every((d) => Math.round(d) % 100 === 0);
}

/** Semitone set of a 12-TET scale, relative to tonic. */
export function semitoneSet(scale: ScaleDef): Set<number> {
  return new Set(scale.degrees.map((d) => mod(Math.round(d / 100), 12)));
}

/** Find a melakarta whose pitch set equals the given 12-TET semitone set (7 notes). */
export function melakartaForSemitones(semis: Set<number>): MelakartaInfo | undefined {
  if (semis.size !== 7) return undefined;
  return MELAKARTAS.find((m) => m.semitones.every((s) => semis.has(s)));
}
