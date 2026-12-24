import { describe, expect, it } from 'vitest';
import type { PitchCurve } from '../../src/audio/types';
import { RECORD_MODEL, confidenceOf, fitRagas } from '../../src/theory/ragaFit';
import { BINS, melodyEvidence, melodyMap, packMap, ragaOdds, readMelodies, turnMap } from '../../src/theory/ragaMelody';
import { RAGAS, ragaById } from '../../src/theory/ragas';
import { MELODIES, RAGA_MODEL } from '../../src/theory/ragas/model';

const HOP = 0.02;
/** Half a second on each note, `seconds` long, with a silence after every fourth. */
const tune = (notes: number[], seconds: number, up = 0): PitchCurve => {
  const midi = Float32Array.from({ length: Math.round(seconds / HOP) }, (_, i) => { const n = Math.floor((i * HOP) / 0.5); return n % 5 === 4 ? NaN : 60 + up + notes[n % notes.length]; });
  return { midi, times: midi.map((_, i) => i * HOP) };
};
const NOTES = [0, 2, 4, 7, 9, 12, 9, 7, 4, 2];
const apart = (a: Float32Array, b: Float32Array) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);

describe('the map of a melody', () => {
  it('is the same from its own Sa, whatever the key', () => {
    const inC = melodyMap(tune(NOTES, 30))!;
    for (const up of [1, 5, 7, 11]) expect(apart(turnMap(melodyMap(tune(NOTES, 30, up))!, up), inC)).toBeLessThan(1e-6);
    expect(apart(turnMap(inC, 7), inC)).toBeGreaterThan(0.05);
  });
  it('does not care about the octave', () => {
    expect(apart(melodyMap(tune(NOTES, 30, 12))!, melodyMap(tune(NOTES, 30))!)).toBeLessThan(1e-6);
  });
  it('is not drawn from a few seconds of melody or from silence', () => {
    expect(melodyMap(tune(NOTES, 8))).toBeNull();
    expect(melodyMap({ midi: new Float32Array(5000).fill(NaN), times: Float32Array.from({ length: 5000 }, (_, i) => i * HOP) })).toBeNull();
    expect(melodyMap({ midi: new Float32Array(0), times: new Float32Array(0) })).toBeNull();
  });
  it('survives being stored', () => {
    const map = melodyMap(tune(NOTES, 30))!, { mean } = readMelodies({ ...MELODIES, mean: packMap(map), ragas: {} });
    expect(apart(mean, map)).toBeLessThan(Math.max(...map) / 200);
    expect(() => readMelodies({ ...MELODIES, mean: { scale: 1, cells: btoa('short') } })).toThrow(/cells/);
  });
});

describe('the learned melodies', () => {
  it('name only ragas the app knows, and say where they come from', () => {
    const ids = Object.keys(MELODIES.ragas);
    expect(ids.length).toBe(RAGAS.length);
    for (const id of ids) expect(ragaById(id), id).toBeDefined();
    for (const r of Object.values(MELODIES.ragas)) expect(r.performers).toBeGreaterThan(0);
    expect(MELODIES.source).toMatch(/Raga Recognition Dataset.*zenodo\.org.*iTunes/);
    expect(MELODIES.licence).toMatch(/CC BY 4\.0/);
  });
  it('give odds for exactly those ragas', () => {
    const odds = ragaOdds(new Float32Array(BINS * BINS), RAGA_MODEL.melodies!);
    expect([...odds.keys()].sort()).toEqual(Object.keys(MELODIES.ragas).sort());
    for (const v of odds.values()) expect(Number.isFinite(v)).toBe(true);
  });
  it('count for a raga when they fit and against it when they do not, but never without limit', () => {
    expect(melodyEvidence(4)).toBeGreaterThan(melodyEvidence(0));
    expect(melodyEvidence(-3.5)).toBe(0);
    expect(melodyEvidence(-12)).toBeLessThan(0);
    expect(melodyEvidence(-50)).toBe(melodyEvidence(-12));
  });
  it('add to what the written record says, for ragas with recordings only', () => {
    const melodies = { ...RAGA_MODEL.melodies!, ragas: new Map([...RAGA_MODEL.melodies!.ragas].filter(([id]) => id !== 'yaman')) };
    const curve = tune(NOTES, 40), { matches } = fitRagas(curve, { saPc: 0, model: { ...RAGA_MODEL, melodies } }), alone = fitRagas(curve, { saPc: 0, model: RECORD_MODEL }).matches;
    expect(matches.length).toBe(RAGAS.length);
    for (const m of matches) {
      const written = alone.find((r) => r.raga === m.raga)!;
      expect(m.odds === null, m.raga.name).toBe(m.raga.id === 'yaman');
      if (m.odds === null) expect(m.score).toBeCloseTo(written.score, 6); else expect(m.score - written.score).toBeCloseTo(melodyEvidence(m.odds), 6);
    }
  });
  it('can make a match surer or less sure', () => {
    const [top] = fitRagas(tune(NOTES, 40), { saPc: 0, model: RAGA_MODEL }).matches;
    expect(confidenceOf({ ...top, share: 0.9, telling: 0, odds: 3 })).toBe('clear');
    expect(confidenceOf({ ...top, share: 0.75, telling: 0, odds: 0.5 })).toBe('likely');
    expect(confidenceOf({ ...top, share: 0.9, telling: 0, odds: null })).toBe('tentative');
    expect(confidenceOf({ ...top, share: 0.9, telling: 2, odds: -4 })).toBe('tentative');
    expect(confidenceOf({ ...top, share: 0.6, telling: 2, odds: -4 })).toBe('unclear');
  });
});
