/**
 * What the app knows about one Hindustani raga, and the small phrase language the records are written in.
 *
 * Phrases are space-separated swaras in the app's Bhatkhande letters (S r R g G m M P d D n N):
 *   N.   lower octave        S'   upper octave       G-   held (each dash holds longer)
 *   /P   reached by a glide (meend) from the note before
 *   g~   slow oscillation (andolan)     D=   fast shake (gamak)     (n)D  touched from n (kan)
 *   ,    a breath
 */
import { HINDUSTANI_SHORT } from '../notation';
import { melakarta } from '../scales';

export type Swara = 'S' | 'r' | 'R' | 'g' | 'G' | 'm' | 'M' | 'P' | 'd' | 'D' | 'n' | 'N';
export const SWARAS = HINDUSTANI_SHORT as readonly Swara[];
/** Semitones above Sa. */
export const swaraPc = (s: Swara): number => SWARAS.indexOf(s);

export type Thaat = 'Bilawal' | 'Kalyan' | 'Khamaj' | 'Kafi' | 'Asavari' | 'Bhairavi' | 'Bhairav' | 'Marwa' | 'Poorvi' | 'Todi';
export const THAAT_SWARAS: Record<Thaat, readonly Swara[]> = {
  Bilawal: ['S', 'R', 'G', 'm', 'P', 'D', 'N'],
  Kalyan: ['S', 'R', 'G', 'M', 'P', 'D', 'N'],
  Khamaj: ['S', 'R', 'G', 'm', 'P', 'D', 'n'],
  Kafi: ['S', 'R', 'g', 'm', 'P', 'D', 'n'],
  Asavari: ['S', 'R', 'g', 'm', 'P', 'd', 'n'],
  Bhairavi: ['S', 'r', 'g', 'm', 'P', 'd', 'n'],
  Bhairav: ['S', 'r', 'G', 'm', 'P', 'd', 'N'],
  Marwa: ['S', 'r', 'G', 'M', 'P', 'D', 'N'],
  Poorvi: ['S', 'r', 'G', 'M', 'P', 'd', 'N'],
  Todi: ['S', 'r', 'g', 'M', 'P', 'd', 'N'],
};

/** Watches of the day, three hours each: 1 = 6–9 am … 5 = 6–9 pm … 8 = 3–6 am. */
export type Prahar = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const PRAHAR_LABEL: Record<Prahar, string> = {
  1: 'early morning, 6–9 am', 2: 'late morning, 9–12', 3: 'early afternoon, 12–3 pm', 4: 'late afternoon to sunset, 3–6 pm',
  5: 'evening, 6–9 pm', 6: 'night, 9–12', 7: 'after midnight, 12–3 am', 8: 'before dawn, 3–6 am',
};
export const praharOfHour = (hour: number): Prahar => (Math.floor((((hour - 6) % 24) + 24) % 24 / 3) + 1) as Prahar;

export interface Confusable {
  /** Record id when the look-alike is in the corpus. */
  id?: string;
  name: string;
  /** How to hear the difference, in words a listener can use. */
  tell: string;
}

export interface Bandish { title: string; form: string }

export interface Raga {
  id: string;
  name: string;
  aliases?: string[];
  /** Null for ragas borrowed from Carnatic parent scales outside the ten thaats; then `melakarta` is set. */
  thaat: Thaat | null;
  melakarta?: number;
  /** Notes the raga uses that its thaat does not contain. */
  outsideThaat?: Swara[];
  aroha: string;
  avaroha: string;
  vadi: Swara;
  samvadi: Swara;
  /** Notes phrases come to rest on. */
  nyas: Swara[];
  /** Notes of the raga that are only touched, never dwelt on. */
  weak?: Swara[];
  /** Notes outside the ascent and descent that many artists still touch. */
  passing?: Swara[];
  /** Where the raga lives: lower tetrachord, upper tetrachord, or both. */
  emphasis: 'purvang' | 'uttarang' | 'both';
  /** Signature phrases, most telling first. */
  pakad: string[];
  /** Typical movement beyond the signature phrases. */
  chalan: string[];
  /** Treatment of particular notes. */
  ornaments?: string[];
  prahar: Prahar[];
  season?: string;
  rasa: string[];
  feeling: string;
  confusables: Confusable[];
  bandish: Bandish[];
  /** Points on which the references disagree. */
  disputed?: string[];
}

// ------------------------------------------------------------------ phrases
export interface PhraseNote {
  swara: Swara;
  /** Semitones above middle Sa. */
  semi: number;
  /** Number of dashes: 0 = passing, 1+ = held. */
  hold: number;
  meend: boolean;
  andolan: boolean;
  gamak: boolean;
  kan?: Swara;
  /** A breath follows. */
  breath: boolean;
}

const TOKEN = /^(\/)?(?:\(([SrRgGmMPdDnN])\))?([SrRgGmMPdDnN])([.']{0,2})([~=]?)(-*)$/;

export function parsePhrase(text: string): PhraseNote[] {
  const out: PhraseNote[] = [];
  for (const tok of text.trim().split(/\s+/)) {
    if (tok === ',') {
      if (!out.length) throw new Error(`phrase starts with a breath: "${text}"`);
      out[out.length - 1].breath = true;
      continue;
    }
    const m = TOKEN.exec(tok);
    if (!m) throw new Error(`cannot read "${tok}" in phrase "${text}"`);
    const swara = m[3] as Swara;
    const octave = m[4].startsWith("'") ? m[4].length : -m[4].length;
    if (m[1] && !out.length) throw new Error(`a glide needs a note before it: "${text}"`);
    out.push({
      swara, semi: swaraPc(swara) + 12 * octave, hold: m[6].length,
      meend: Boolean(m[1]), andolan: m[5] === '~', gamak: m[5] === '=', kan: m[2] as Swara | undefined, breath: false,
    });
  }
  return out;
}

const inScaleOrder = (set: Iterable<Swara>): Swara[] => [...new Set(set)].sort((a, b) => swaraPc(a) - swaraPc(b));
const swarasIn = (phrase: string): Swara[] => inScaleOrder(parsePhrase(phrase).map((n) => n.swara));

// ------------------------------------------------------------------ facts derived from the record
export const arohaSwaras = (r: Raga): Swara[] => swarasIn(r.aroha);
export const avarohaSwaras = (r: Raga): Swara[] => swarasIn(r.avaroha);
export const ragaSwaras = (r: Raga): Swara[] => inScaleOrder([...arohaSwaras(r), ...avarohaSwaras(r)]);

export type Jati = 'audav' | 'shadav' | 'sampurna';
export const JATI_LABEL: Record<Jati, string> = { audav: 'audav (5 notes)', shadav: 'shadav (6 notes)', sampurna: 'sampurna (7 notes)' };
/** Counts scale degrees, so both forms of one degree (m and M) count once. */
export function jatiOf(swaras: Swara[]): Jati {
  const degrees = new Set(swaras.map((s) => s.toLowerCase())).size;
  return degrees <= 5 ? 'audav' : degrees === 6 ? 'shadav' : 'sampurna';
}

/** Notes of the raga left out on the way up, and on the way down. */
export function varjit(r: Raga): { aroha: Swara[]; avaroha: Swara[] } {
  const up = new Set(arohaSwaras(r)), down = new Set(avarohaSwaras(r));
  return { aroha: ragaSwaras(r).filter((s) => !up.has(s)), avaroha: ragaSwaras(r).filter((s) => !down.has(s)) };
}

/** Scale degrees the raga never uses in any form, by their plain names. */
export function absentDegrees(r: Raga): string[] {
  const used = new Set(ragaSwaras(r).map((s) => s.toLowerCase()));
  return [['r', 'Re'], ['g', 'Ga'], ['m', 'Ma'], ['p', 'Pa'], ['d', 'Dha'], ['n', 'Ni']].filter(([d]) => !used.has(d)).map(([, name]) => name);
}

/** Does the line double back on itself (vakra)? */
export function isVakra(phrase: string, direction: 'up' | 'down'): boolean {
  const semis = parsePhrase(phrase).map((n) => n.semi);
  return semis.some((v, i) => i > 0 && (direction === 'up' ? v < semis[i - 1] : v > semis[i - 1]));
}

/** The notes the record's parent scale contains. */
export function parentSwaras(r: Raga): readonly Swara[] {
  if (r.thaat) return THAAT_SWARAS[r.thaat];
  if (!r.melakarta) throw new Error(`${r.id}: needs a thaat or a melakarta`);
  return melakarta(r.melakarta).semitones.map((s) => SWARAS[s]);
}

// ------------------------------------------------------------------ validation
/** Every problem found in a record; empty when it is sound. */
export function validateRaga(r: Raga, knownIds: ReadonlySet<string>): string[] {
  const bad: string[] = [];
  const check = (ok: boolean, msg: string) => { if (!ok) bad.push(`${r.id}: ${msg}`); };
  const list = (xs: readonly unknown[]) => xs.join(' ');
  let notes: Swara[];
  try {
    notes = ragaSwaras(r);
    for (const p of [...r.pakad, ...r.chalan]) parsePhrase(p);
  } catch (e) {
    return [`${r.id}: ${(e as Error).message}`];
  }
  const has = new Set(notes), allowed = new Set([...notes, ...(r.passing ?? [])]);
  check(/^[a-z]+(-[a-z]+)*$/.test(r.id), 'id must be lowercase words joined by hyphens');
  check(r.name.trim().length > 0, 'needs a name');
  check(has.has('S'), 'Sa is never omitted');
  check(new Set(notes.map((s) => s.toLowerCase())).size >= 5, 'a raga needs at least five scale degrees');
  check((r.thaat === null) === (r.melakarta !== undefined), 'set a melakarta exactly when there is no thaat');

  const up = parsePhrase(r.aroha), down = parsePhrase(r.avaroha);
  check(up[up.length - 1].semi === 12, "the ascent must end on S'");
  check(down[down.length - 1].semi === 0, 'the descent must end on S');
  check(up[0].semi <= 0, 'the ascent must start at or below Sa');
  check(down[0].semi >= 12, "the descent must start at or above S'");

  if (r.thaat !== null || r.melakarta !== undefined) {
    const parent = new Set(parentSwaras(r));
    const outside = notes.filter((s) => !parent.has(s));
    const declared = inScaleOrder(r.outsideThaat ?? []);
    check(list(outside) === list(declared), `notes outside the parent scale are [${list(outside)}], declared [${list(declared)}]`);
  }
  check(has.has(r.vadi), `vadi ${r.vadi} is not in the raga`);
  check(has.has(r.samvadi), `samvadi ${r.samvadi} is not in the raga`);
  const gap = (swaraPc(r.samvadi) - swaraPc(r.vadi) + 12) % 12;
  check(gap >= 4 && gap <= 8, `vadi and samvadi should sit about a fourth or fifth apart, found ${gap} semitones`);
  check(r.nyas.length > 0 && r.nyas.every((s) => has.has(s)), 'resting notes must be notes of the raga');
  check((r.weak ?? []).every((s) => has.has(s) && s !== r.vadi && s !== r.samvadi && !r.nyas.includes(s)), 'weak notes must be in the raga and not also be vadi, samvadi or resting notes');
  check((r.passing ?? []).every((s) => !has.has(s)), 'passing notes must lie outside the ascent and descent');
  check(r.pakad.length > 0, 'needs a signature phrase');
  for (const p of [...r.pakad, ...r.chalan]) {
    const phrase = parsePhrase(p);
    check(phrase.length >= 3, `phrase "${p}" is too short to tell anything`);
    for (let i = 1; i < phrase.length; i++) check(Math.abs(phrase[i].semi - phrase[i - 1].semi) <= 7, `phrase "${p}" leaps more than a fifth, so an octave mark is probably missing`);
    for (const n of phrase) check(allowed.has(n.swara) && (!n.kan || allowed.has(n.kan)), `phrase "${p}" uses a note the raga does not have`);
  }
  check(r.prahar.length > 0, 'needs a time of day');
  check(r.rasa.length > 0 && r.feeling.length >= 40, 'needs a mood and a description');
  check(r.confusables.length > 0, 'needs at least one look-alike');
  check(new Set(r.confusables.map((c) => c.name)).size === r.confusables.length, 'names the same look-alike twice');
  for (const c of r.confusables) {
    check(c.id === undefined || (knownIds.has(c.id) && c.id !== r.id), `look-alike id "${c.id}" is unknown`);
    check(c.tell.length >= 20, `look-alike ${c.name} needs an explanation`);
  }
  return bad;
}
