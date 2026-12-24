/**
 * Which raga is this melody in, and how can you tell?
 *
 * Ragas that share every note cannot be separated by a histogram, so each record is turned into a small grammar and the
 * melody is scored on six clues: note balance, note-to-note movement, signature phrases, resting notes, register, and
 * how often it breaks the raga's rules. For ragas with recordings to learn from, how performers really move through the
 * raga counts as well (ragaMelody.ts); the others stand on their written record alone.
 */
import type { PitchCurve } from '../audio/types';
import { segmentSwaras, type SwaraNote } from '../audio/swara';
import { RAGAS } from './ragas';
import { SWARAS, arohaSwaras, avarohaSwaras, parsePhrase, ragaSwaras, swaraPc, type Raga, type Swara } from './ragas/schema';
import { mod } from './pitch';
import { melodyEvidence, melodyMap, ragaOdds, turnMap, type Melodies } from './ragaMelody';

// ------------------------------------------------------------------ what was sung
/** Index of a step from one pitch class to another, going up or down. */
const step = (from: number, to: number, up: boolean) => (from * 12 + to) * 2 + (up ? 0 : 1);
const STEPS = 288;

export interface MelodySummary {
  notes: SwaraNote[];
  /** Seconds on steady notes. */
  seconds: number;
  /** Share of time per swara. */
  hist: number[];
  /** Share of resting time per swara: long notes and notes before a breath. */
  rests: number[];
  /** Counts of note-to-note steps, see step(). */
  steps: Float64Array;
  stepCount: number;
  /** Share of time in the lower octave, the lower tetrachord (Sa to Ma) and the upper one (Pa to Ni and above). */
  register: { low: number; lower: number; upper: number };
}

const RESTING_SECONDS = 0.55;
/** Notes further apart than this do not form a step. */
const PHRASE_GAP = 1.2;

const normalize = (v: number[]) => { const s = v.reduce((a, b) => a + b, 0); return s > 0 ? v.map((x) => x / s) : v; };

export function summarizeMelody(notes: SwaraNote[]): MelodySummary {
  const hist = new Array<number>(12).fill(0), rests = new Array<number>(12).fill(0), steps = new Float64Array(STEPS);
  let seconds = 0, stepCount = 0, low = 0, lower = 0, upper = 0;
  // A drawn-out alap and a fast song rest on different timescales, so "long" also scales with the piece.
  const lengths = notes.map((n) => n.steady).sort((a, b) => a - b);
  const long = Math.max(RESTING_SECONDS, lengths[Math.floor(lengths.length * 0.8)] ?? 0);
  notes.forEach((n, i) => {
    const pc = mod(n.semi, 12), next = notes[i + 1];
    const t = Math.min(n.steady, 6);
    hist[pc] += t; seconds += n.steady;
    if (n.semi < 0) low += t; else if (n.semi < 6) lower += t; else upper += t;
    const breath = !next || next.rest > 0.3;
    if (t >= long || (breath && t > 0.25)) rests[pc] += t;
    if (next && next.rest < PHRASE_GAP && next.semi !== n.semi) { steps[step(pc, mod(next.semi, 12), next.semi > n.semi)]++; stepCount++; }
  });
  const total = low + lower + upper || 1;
  return { notes, seconds, hist: normalize(hist), rests: normalize(rests), steps, stepCount, register: { low: low / total, lower: lower / total, upper: upper / total } };
}

// ------------------------------------------------------------------ what each raga expects
export interface Grammar {
  raga: Raga;
  hist: number[];
  rests: number[];
  /** P(next note, direction | note), see step(). */
  steps: Float64Array;
  phrases: Phrase[];
  up: ReadonlySet<number>;
  down: ReadonlySet<number>;
  known: ReadonlySet<number>;
}
interface Phrase { text: string; signature: boolean; semis: number[]; /** Higher when fewer ragas could sing it. */ rarity: number; /** See isRun(). */ run: boolean }

const FLOOR = 0.004;

function noteBalance(r: Raga): number[] {
  const w = new Array<number>(12).fill(0);
  for (const s of ragaSwaras(r)) w[swaraPc(s)] = r.weak?.includes(s) ? 0.35 : r.nyas.includes(s) ? 1.4 : 1;
  for (const s of r.passing ?? []) w[swaraPc(s)] = 0.08;
  w[swaraPc(r.vadi)] += 0.8; w[swaraPc(r.samvadi)] += 0.4;
  if (!r.weak?.includes('S')) w[0] += 0.6;
  return normalize(normalize(w).map((x) => x + FLOOR));
}

function restBalance(r: Raga): number[] {
  const w = new Array<number>(12).fill(0);
  for (const s of ragaSwaras(r)) w[swaraPc(s)] = r.weak?.includes(s) ? 0.15 : 0.4;
  for (const s of r.nyas) w[swaraPc(s)] = 1.3;
  w[swaraPc(r.vadi)] += 0.9; w[swaraPc(r.samvadi)] += 0.4;
  if (!r.weak?.includes('S')) w[0] += 0.8;
  return normalize(normalize(w).map((x) => x + FLOOR));
}

function stepBalance(r: Raga, hist: number[]): Float64Array {
  const c = new Float64Array(STEPS);
  const add = (text: string, weight: number) => {
    const p = parsePhrase(text);
    for (let i = 1; i < p.length; i++) if (p[i].semi !== p[i - 1].semi) c[step(mod(p[i - 1].semi, 12), mod(p[i].semi, 12), p[i].semi > p[i - 1].semi)] += weight;
  };
  add(r.aroha, 2); add(r.avaroha, 2);
  for (const p of r.pakad) add(p, 1.5);
  for (const p of r.chalan) add(p, 1);
  const up = new Set(arohaSwaras(r)), down = new Set(avarohaSwaras(r));
  // Steps the record does not spell out are still possible when the raga allows the note in that direction.
  for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) if (a !== b) for (const rising of [true, false]) {
    const distance = rising ? mod(b - a, 12) : mod(a - b, 12);
    const allowed = (rising ? up : down).has(SWARAS[b]) ? 1 : 0.12;
    c[step(a, b, rising)] += 1.6 * hist[b] * allowed * Math.exp(-(distance - 1) / 3);
  }
  for (let a = 0; a < 12; a++) {
    let s = 0;
    for (let k = 0; k < 24; k++) s += c[a * 24 + k];
    for (let k = 0; k < 24; k++) c[a * 24 + k] = (c[a * 24 + k] / s + 0.002) / 1.048;
  }
  return c;
}

/** Could this raga sing the phrase without breaking its own rules? */
function permits(up: ReadonlySet<number>, down: ReadonlySet<number>, semis: number[]): boolean {
  return semis.every((v, i) => {
    const pc = mod(v, 12);
    if (i === 0) return up.has(pc) || down.has(pc);
    return (v > semis[i - 1] ? up : down).has(pc);
  });
}

/**
 * A straight run up or down the raga's own notes. Any tune in those notes contains some, whatever its style, so a run
 * helps to choose between ragas but proves nothing on its own. A turn or a skipped note does.
 */
function isRun(semis: number[], notes: ReadonlySet<number>): boolean {
  const dir = Math.sign(semis[1] - semis[0]);
  for (let i = 1; i < semis.length; i++) {
    if (Math.sign(semis[i] - semis[i - 1]) !== dir) return false;
    for (let s = semis[i - 1] + dir; s !== semis[i]; s += dir) if (notes.has(mod(s, 12))) return false;
  }
  return true;
}

const collapse = (semis: number[]) => semis.filter((v, i) => i === 0 || v !== semis[i - 1]);

function buildGrammars(ragas: readonly Raga[]): Grammar[] {
  const sets = ragas.map((r) => ({ up: new Set(arohaSwaras(r).map(swaraPc)), down: new Set(avarohaSwaras(r).map(swaraPc)) }));
  return ragas.map((raga, i) => {
    const hist = noteBalance(raga);
    const seen = new Set<string>(), own = new Set(ragaSwaras(raga).map(swaraPc));
    const phrases: Phrase[] = [];
    for (const [text, signature] of [...raga.pakad.map((p) => [p, true] as const), ...raga.chalan.map((p) => [p, false] as const)]) {
      const semis = collapse(parsePhrase(text).map((n) => n.semi));
      if (semis.length < 3 || seen.has(semis.join())) continue;
      seen.add(semis.join());
      const singers = sets.filter((s, j) => j === i || permits(s.up, s.down, semis)).length;
      phrases.push({ text, signature, semis, rarity: Math.log(ragas.length / singers) / Math.log(ragas.length), run: isRun(semis, own) });
    }
    const known = new Set([...own, ...(raga.passing ?? []).map(swaraPc)]);
    return { raga, hist, rests: restBalance(raga), steps: stepBalance(raga, hist), phrases, up: sets[i].up, down: sets[i].down, known };
  });
}

/** Grammars from the written records alone. */
export const RECORD_GRAMMARS: readonly Grammar[] = buildGrammars(RAGAS);

// ------------------------------------------------------------------ clues
export const CLUES = ['notes', 'movement', 'phrases', 'rests', 'register', 'rules'] as const;
export type Clue = (typeof CLUES)[number];
export type ClueValues = Record<Clue, number>;

export interface PhraseHit { text: string; signature: boolean; count: number; /** Start and end of the first few hearings. */ at: Array<[number, number]>; rarity: number; /** Only a straight run along the scale. */ run: boolean }
export interface RuleBreak { swara: Swara; when: 'rising' | 'falling' | 'foreign'; count: number }

/** Finds a phrase in any octave. One quick extra note between two phrase notes is an ornament, not a mismatch. */
function findPhrase(notes: SwaraNote[], semis: number[]): Array<[number, number]> {
  const hits: Array<[number, number]> = [];
  for (let i = 0; i + semis.length <= notes.length; i++) {
    const shift = notes[i].semi - semis[0];
    if (mod(shift, 12) !== 0) continue;
    let j = i, ok = true;
    for (let k = 1; k < semis.length && ok; k++) {
      const want = semis[k] + shift;
      const a = notes[j + 1], b = notes[j + 2];
      if (a && a.semi === want && a.rest < PHRASE_GAP * 1.6) j += 1;
      else if (a && b && b.semi === want && a.steady < 0.13 && a.rest < 0.3 && b.rest < 0.3) j += 2;
      else ok = false;
    }
    if (ok) { hits.push([notes[i].start, notes[j].end]); i = j - 1; }
  }
  return hits;
}

export function phraseHits(m: MelodySummary, g: Grammar): PhraseHit[] {
  const hits: PhraseHit[] = [];
  for (const p of g.phrases) {
    const at = findPhrase(m.notes, p.semis);
    if (at.length) hits.push({ text: p.text, signature: p.signature, count: at.length, at: at.slice(0, 4), rarity: p.rarity, run: p.run });
  }
  return hits.sort((a, b) => (b.rarity + (b.signature ? 0.3 : 0)) * Math.log1p(b.count) - (a.rarity + (a.signature ? 0.3 : 0)) * Math.log1p(a.count));
}

export function ruleBreaks(m: MelodySummary, g: Grammar): RuleBreak[] {
  const counts = new Map<string, RuleBreak>();
  const add = (pc: number, when: RuleBreak['when'], n: number) => {
    const key = `${pc}${when}`, cur = counts.get(key);
    if (cur) cur.count += n; else counts.set(key, { swara: SWARAS[pc], when, count: n });
  };
  for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) for (const rising of [true, false]) {
    const n = m.steps[step(a, b, rising)];
    if (!n) continue;
    if (!g.known.has(b)) add(b, 'foreign', n);
    else if (!(rising ? g.up : g.down).has(b) && (rising ? g.down : g.up).has(b)) add(b, rising ? 'rising' : 'falling', n);
  }
  return [...counts.values()].sort((x, y) => y.count - x.count);
}

const crossEntropy = (p: number[], q: number[]) => p.reduce((a, v, i) => a + v * Math.log(q[i]), 0);

/** The clues that training changes: they compare the melody with a grammar's own distributions. */
export function balanceClues(m: MelodySummary, g: Grammar): Pick<ClueValues, 'notes' | 'movement' | 'rests'> {
  let movement = 0;
  for (let k = 0; k < STEPS; k++) if (m.steps[k]) movement += m.steps[k] * Math.log(g.steps[k]);
  return {
    notes: crossEntropy(m.hist, g.hist),
    movement: movement / Math.max(1, m.stepCount),
    rests: m.rests.some((v) => v > 0) ? crossEntropy(m.rests, g.rests) : crossEntropy(m.hist, g.rests),
  };
}

const phraseScore = (hits: PhraseHit[], m: MelodySummary) => {
  const per = Math.max(1, m.stepCount) / 60;
  return hits.reduce((a, h) => a + h.rarity * (h.signature ? 1.5 : 1) * (1 - Math.exp(-h.count / per)), 0);
};

export function clueValues(m: MelodySummary, g: Grammar, hits = phraseHits(m, g)): ClueValues {
  const broken = ruleBreaks(m, g).reduce((a, b) => a + b.count * (b.when === 'foreign' ? 1 : 0.6), 0);
  const lean = g.raga.emphasis === 'both' ? 0 : g.raga.emphasis === 'uttarang' ? 1 : -1;
  return {
    ...balanceClues(m, g),
    phrases: phraseScore(hits, m),
    register: lean * (m.register.upper - m.register.lower - 0.5 * m.register.low),
    rules: -broken / Math.max(1, m.stepCount),
  };
}

// ------------------------------------------------------------------ ranking
export type Weights = Record<Clue, number>;
export const DEFAULT_WEIGHTS: Weights = { notes: 4, movement: 4, phrases: 1, rests: 1.5, register: 1, rules: 4 };

export interface RagaModel {
  grammars: readonly Grammar[];
  weights: Weights;
  /** Turns differences between scores into belief, set so that the shares shown are about as often right as they say. */
  sureness: number;
  /** What recorded performances sound like, for the ragas that have some. */
  melodies?: Melodies;
}
export const RECORD_MODEL: RagaModel = { grammars: RECORD_GRAMMARS, weights: DEFAULT_WEIGHTS, sureness: 0.6 };

export interface RagaMatch {
  raga: Raga;
  score: number;
  /** Share of belief among all ragas in the corpus, 0 to 1. Unless Sa was given, doubt about Sa takes its part of it. */
  share: number;
  clues: ClueValues;
  /** The phrases clue without straight scale runs: what was heard that only a raga explains. */
  telling: number;
  /** Log-odds from recorded performances of this raga; null when it has none or there is too little melody. */
  odds: number | null;
}

/** `odds` comes from ragaOdds() for the same Sa. */
export function rankRagas(m: MelodySummary, model: RagaModel, odds?: Map<string, number>): RagaMatch[] {
  const out = model.grammars.map((g) => {
    const hits = phraseHits(m, g), clues = clueValues(m, g, hits);
    const heard = odds?.get(g.raga.id) ?? null;
    const score = CLUES.reduce((a, c) => a + model.weights[c] * clues[c], 0) + (heard === null ? 0 : melodyEvidence(heard));
    return { raga: g.raga, clues, telling: phraseScore(hits.filter((h) => !h.run), m), odds: heard, score, share: 0 };
  });
  out.sort((a, b) => b.score - a.score);
  const top = out[0].score, total = out.reduce((a, r) => a + Math.exp(model.sureness * (r.score - top)), 0);
  for (const r of out) r.share = Math.exp(model.sureness * (r.score - top)) / total;
  return out;
}

export type Confidence = 'clear' | 'likely' | 'tentative' | 'unclear';
/**
 * Below this share the top raga is not worth announcing. On 90-second clips of concerts, judged by the written records
 * alone and with ragas the app does not know among them, it was right for 10 of 83, and being well ahead of the second
 * raga did not make it more reliable.
 */
export const NAMEABLE_SHARE = 0.3;
/**
 * A big share only says the other ragas fit worse, which is also true of a tune that is in no raga at all. Hearing the
 * raga's own phrases, beyond runs along its scale, separates the two, and so do recorded performances of the raga: the
 * answer stays tentative unless one of them speaks for it, and a melody unlike every recording of its raga is not named.
 */
export function confidenceOf(m: RagaMatch): Confidence {
  const odds = m.odds ?? NaN, unlike = odds < -2;
  if (m.share < NAMEABLE_SHARE || (unlike && m.share < 0.7)) return 'unclear';
  if (!unlike && m.share >= 0.7 && (m.telling >= 1 || odds >= 2)) return 'clear';
  if (!unlike && m.share >= 0.5 && (m.telling >= 0.3 || odds >= 0)) return 'likely';
  return 'tentative';
}

// ------------------------------------------------------------------ the whole answer for one recording
/** Less melody than this says nothing about a raga. */
export const MIN_MELODY_SECONDS = 6;
export const MIN_STEPS = 10;

export interface RestingNote { swara: Swara; share: number; role: 'vadi' | 'samvadi' | 'resting' | 'other' }

export interface RagaEvidence {
  phrases: PhraseHit[];
  resting: RestingNote[];
  breaks: RuleBreak[];
  /** Share of note-to-note steps that follow the raga's ascent and descent. */
  ruleFit: number;
  /** Share of steps onto notes outside both that the raga still allows in passing. */
  passingShare: number;
  steps: number;
}

export interface RagaFit {
  /** Pitch class of Sa. */
  saPc: number;
  /** Ranked, best first; empty when there is too little melody. */
  matches: RagaMatch[];
  summary: MelodySummary;
}

export function evidenceFor(m: MelodySummary, raga: Raga, model: RagaModel = RECORD_MODEL): RagaEvidence {
  const g = model.grammars.find((x) => x.raga.id === raga.id);
  if (!g) throw new Error(`no grammar for ${raga.id}`);
  const breaks = ruleBreaks(m, g), brief = new Set((raga.passing ?? []).map(swaraPc));
  let passing = 0;
  for (let k = 0; k < STEPS; k++) if (m.steps[k] && brief.has(Math.floor(k / 2) % 12)) passing += m.steps[k];
  const resting = m.rests
    .map((share, pc): RestingNote => {
      const swara = SWARAS[pc];
      return { swara, share, role: swara === raga.vadi ? 'vadi' : swara === raga.samvadi ? 'samvadi' : raga.nyas.includes(swara) ? 'resting' : 'other' };
    })
    .filter((x) => x.share >= 0.08)
    .sort((a, b) => b.share - a.share);
  return {
    phrases: phraseHits(m, g), resting, breaks, steps: m.stepCount,
    ruleFit: m.stepCount ? 1 - (passing + breaks.reduce((a, b) => a + b.count, 0)) / m.stepCount : 0,
    passingShare: m.stepCount ? passing / m.stepCount : 0,
  };
}

/** 0 to 1: how strongly the melody speaks in the phrases of one raga. Notes alone never count, since any tune fits some scale. */
export function phraseEvidence(fit: RagaFit, model: RagaModel): number {
  const top = fit.matches[0];
  if (!top || top.share < 0.7) return 0;
  const signatures = evidenceFor(fit.summary, top.raga, model).phrases.filter((p) => p.signature && !p.run).length;
  return signatures >= 2 ? Math.max(0, Math.min(1, (top.telling - 1) / 2)) : 0;
}

/** The Sa octave that holds the most melody. */
export function middleSa(curve: PitchCurve, saPc: number): number {
  const time = new Map<number, number>();
  for (const v of curve.midi) if (!Number.isNaN(v)) { const ref = saPc + 12 * Math.floor((v + 0.5 - saPc) / 12); time.set(ref, (time.get(ref) ?? 0) + 1); }
  let best = 60 + saPc, most = 0;
  for (const [ref, t] of time) if (t > most) { most = t; best = ref; }
  return best;
}

/**
 * How much the tanpura and the key finder count beside the raga scores when choosing Sa. The key finder only matters where
 * nothing is held, since a raga may avoid its own Sa.
 */
const TANPURA_WEIGHT = 14, KEY_WEIGHT = 1;

/**
 * Finds Sa and the ragas that fit. Every pitch class is tried as Sa and every raga on it; the right pair is where a tanpura
 * would be tuned and where some raga explains the melody. `tanpura` comes from tanpuraSa(), `key` is the key finder's correlation
 * for each tonic. Doubt about Sa lowers every share, because a raga named from the wrong Sa is wrong.
 */
export function fitRagas(curve: PitchCurve, opts: { saPc?: number; tanpura?: number[]; key?: number[]; model?: RagaModel } = {}): RagaFit {
  const model = opts.model ?? RECORD_MODEL, map = model.melodies ? melodyMap(curve) : null;
  const at = (saPc: number): RagaFit => {
    const summary = summarizeMelody(segmentSwaras(curve, middleSa(curve, saPc)));
    const enough = summary.seconds >= MIN_MELODY_SECONDS && summary.stepCount >= MIN_STEPS;
    return { saPc, summary, matches: enough ? rankRagas(summary, model, map && model.melodies ? ragaOdds(turnMap(map, saPc), model.melodies) : undefined) : [] };
  };
  if (opts.saPc !== undefined) return at(opts.saPc);
  const fits = Array.from({ length: 12 }, (_, pc) => at(pc));
  const belief = fits.map((f, pc) => TANPURA_WEIGHT * (opts.tanpura?.[pc] ?? 0) + KEY_WEIGHT * (opts.key?.[pc] ?? 0)
    + (f.matches.length ? model.sureness * f.matches[0].score - Math.log(f.matches[0].share) : 0));
  const top = Math.max(...belief), total = belief.reduce((a, b) => a + Math.exp(b - top), 0), best = fits[belief.indexOf(top)];
  return { ...best, matches: best.matches.map((m) => ({ ...m, share: m.share / total })) };
}
