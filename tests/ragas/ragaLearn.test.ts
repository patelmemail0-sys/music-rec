import { describe, it, expect } from 'vitest';
import { RAGAS } from '../../src/theory/ragas';
import { CLUES, DEFAULT_WEIGHTS, RECORD_GRAMMARS, RECORD_MODEL, clueValues, rankRagas, summarizeMelody } from '../../src/theory/ragaFit';
import { addObserved, adjust, emptyObserved, fitWeights, modelFrom, observe, type Example, type Learned } from '../../src/theory/ragaLearn';
import { LEARNED } from '../../src/theory/ragas/model';
import { segmentSwaras } from '../../src/audio/swara';
import { sing } from './sing';

const at = (id: string) => RAGAS.findIndex((r) => r.id === id);
const hear = (phrases: string[]) => summarizeMelody(segmentSwaras(sing(phrases), 60));
const line = hear(['S R G P D- , P D-', 'D P G R S', 'S R G P D-', "D S' D- P G R S"]);

describe('learning from recordings', () => {
  it('leaves a raga nobody recorded exactly as written', () => {
    const g = RECORD_GRAMMARS[0];
    expect(adjust(g, undefined, 3)).toBe(g);
    expect(modelFrom(null)).toBe(RECORD_MODEL);
  });
  it('moves the record toward what was heard, and further with more recordings', () => {
    const g = RECORD_GRAMMARS[at('bhupali')], one = observe(line), five = emptyObserved();
    for (let i = 0; i < 5; i++) addObserved(five, one);
    const a = adjust(g, one, 3), b = adjust(g, five, 3), D = 9;
    expect(line.hist[D]).toBeGreaterThan(g.hist[D]);
    expect(a.hist[D]).toBeGreaterThan(g.hist[D]);
    expect(b.hist[D]).toBeGreaterThan(a.hist[D]);
    expect(b.hist[D]).toBeLessThan(line.hist[D]);
  });
  it('keeps every distribution proper', () => {
    const g = adjust(RECORD_GRAMMARS[at('bhupali')], observe(line), 3);
    expect(g.hist.reduce((x, y) => x + y, 0)).toBeCloseTo(1);
    expect(g.rests.reduce((x, y) => x + y, 0)).toBeCloseTo(1);
    for (let a = 0; a < 12; a++) expect(g.steps.slice(a * 24, a * 24 + 24).reduce((x, y) => x + y, 0)).toBeCloseTo(1);
    expect(Math.min(...g.hist, ...g.rests, ...g.steps)).toBeGreaterThan(0);
  });
  it('takes a recording back out without a trace', () => {
    const base = observe(line), both = addObserved(addObserved(emptyObserved(), base), observe(hear(['N. R G M P M G R S'])));
    addObserved(both, observe(hear(['N. R G M P M G R S'])), -1);
    both.hist.forEach((v, i) => expect(v).toBeCloseTo(base.hist[i]));
    both.steps.forEach((v, i) => expect(v).toBeCloseTo(base.steps[i]));
    expect(both.tracks).toBe(1);
  });
});

describe('fitting the clue weights', () => {
  const examples: Example[] = RAGAS.map((r, answer) => ({ answer, clues: RECORD_GRAMMARS.map((g) => { const v = clueValues(hear([...r.pakad, r.aroha, r.avaroha]), g); return CLUES.map((c) => v[c]); }) }));
  const loss = (w: number[]) => examples.reduce((a, e) => {
    const z = e.clues.map((r) => r.reduce((s, v, i) => s + v * w[i], 0)), top = Math.max(...z);
    return a - (z[e.answer] - top - Math.log(z.reduce((s, v) => s + Math.exp(v - top), 0)));
  }, 0);
  it('explains the examples at least as well as where it started, with no negative weight', () => {
    const start = { ...DEFAULT_WEIGHTS, movement: 0.5, phrases: 0 }, w = fitWeights(examples, start);
    expect(loss(CLUES.map((c) => w[c]))).toBeLessThan(loss(CLUES.map((c) => start[c])));
    for (const c of CLUES) expect(w[c]).toBeGreaterThanOrEqual(0);
  });
  it('turns down a clue that points the wrong way', () => {
    const misleading = examples.map((e) => ({ ...e, clues: e.clues.map((r, i) => r.map((v, c) => (CLUES[c] === 'register' ? (i === e.answer ? -1 : 1) : v))) }));
    expect(fitWeights(misleading, DEFAULT_WEIGHTS).register).toBeLessThan(DEFAULT_WEIGHTS.register);
  });
});

describe('the trained file', () => {
  it('works end to end when present', () => {
    const learned: Learned = { source: 'test', licence: 'test', recordings: 1, albums: 1, prior: 3, weights: DEFAULT_WEIGHTS, ragas: { bhupali: observe(line) } };
    expect(rankRagas(line, modelFrom(learned))[0].raga.id).toMatch(/bhupali|deshkar/);
  });
  it.skipIf(!LEARNED)('names only known ragas, says where it came from and under what licence', () => {
    for (const id of Object.keys(LEARNED!.ragas)) expect(at(id), id).toBeGreaterThanOrEqual(0);
    expect(LEARNED!.source).toMatch(/Saraga/);
    expect(LEARNED!.licence).toMatch(/NC/);
    for (const c of CLUES) expect(Number.isFinite(LEARNED!.weights[c])).toBe(true);
  });
});
