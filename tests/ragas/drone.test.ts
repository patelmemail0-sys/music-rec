import { describe, it, expect } from 'vitest';
import { analyze } from '../../src/audio/analyze';
import { findDrone, removeDrone, tanpuraSa } from '../../src/audio/drone';
import { traditionScores } from '../../src/audio/features';
import { PeakCollector } from '../../src/audio/chroma';
import { readRaga } from '../../src/theory/readRaga';
import { RECORD_MODEL } from '../../src/theory/ragaFit';
import { concat, midiHz, mix, tone } from '../synth-signals';

const SR = 22050;

/** Notes with a rest after each, over a tanpura on Sa and Pa that never stops. */
function overDrone(notes: number[], sound: number, rest: number): Float32Array {
  const each = Math.round((sound + rest) * SR), out = new Float32Array(each * notes.length);
  for (const [m, level] of [[48, 0.12], [55, 0.1], [60, 0.08]]) { const d = tone(midiHz(m), out.length / SR, SR, level); for (let i = 0; i < out.length; i++) out[i] += d[i] ?? 0; }
  notes.forEach((m, k) => { const v = tone(midiHz(m), sound, SR, 0.3); for (let i = 0; i < v.length; i++) out[k * each + i] += v[i]; });
  return out;
}

describe('the drone', () => {
  const notes = [62, 64, 66, 69, 71, 69, 66, 64, 62, 64, 66, 64], sound = 0.7, rest = 0.7;
  const r = analyze(overDrone(notes, sound, rest), SR);
  /** Share of frames, away from note edges, where a curve has a pitch. */
  const voiced = (c: { times: Float32Array; midi: Float32Array }, inRest: boolean) => {
    let n = 0, on = 0;
    c.times.forEach((t, i) => { const p = t % (sound + rest); if (inRest ? p > sound + 0.2 && p < sound + rest - 0.2 : p > 0.2 && p < sound - 0.2) { n++; if (!Number.isNaN(c.midi[i])) on++; } });
    return on / n;
  };

  it('fills the rests of the ordinary melody but not of the lead voice', () => {
    expect(voiced(r.melodyCurve, true)).toBeGreaterThan(0.8);
    expect(voiced(r.leadCurve, true)).toBeLessThan(0.1);
  });
  it('leaves the notes of the lead voice where they were', () => {
    expect(voiced(r.leadCurve, false)).toBeGreaterThan(0.95);
    r.leadCurve.times.forEach((t, i) => {
      const k = Math.floor(t / (sound + rest)), p = t % (sound + rest);
      if (p > 0.2 && p < sound - 0.2) expect(Math.abs(r.leadCurve.midi[i] - notes[k]), `at ${t.toFixed(2)} s`).toBeLessThan(0.5);
    });
  });
  it('is only what sounds most of the time', () => {
    const p = new PeakCollector(100, 300);
    for (let f = 0; f < 100; f++) { p.push(48, 1); if (f < 40) p.push(64, 2); p.endFrame(); }
    const voice = Float32Array.from({ length: 100 }, (_, f) => (f < 40 ? 64 : NaN));
    const peaks = p.finish(), left = removeDrone(peaks, 100, findDrone(peaks, 100, voice));
    expect([...left.midi]).toEqual(Array(40).fill(64));
    expect(left.offsets[100]).toBe(40);
  });
  it('is nothing in silence', () => {
    const peaks = new PeakCollector(10, 10).finish();
    expect(removeDrone(peaks, 10, findDrone(peaks, 10, new Float32Array(10).fill(NaN))).count).toBe(0);
  });
});

describe('the Sa of a tanpura', () => {
  // Four plucked strings, Pa Sa Sa and the low Sa, each with overtones that ring on as they do over a flat bridge.
  const tanpura = (sa: number, first: number, pa = 0.05) => mix(...[[first, pa], [0, 0.04], [0, 0.04], [-12, 0.04]].map(([s, level]) => tone(midiHz(sa + s), 9.6, SR, level, Array.from({ length: 14 }, (_, h) => 0.9 ** h))),
    // Someone sings Re, Ga, Pa and Ni over it and never Sa.
    concat(...[14, 16, 19, 16, 14, 11, 14, 16, 19, 23, 19, 16].map((s) => tone(midiHz(sa + s), 0.8, SR, 0.3))));
  const heard = (x: Float32Array) => analyze(x, SR).tanpura;
  const best = (fit: number[]) => fit.indexOf(Math.max(...fit));

  for (const [who, sa, first] of [['a low voice, with the first string on Pa', 49, -5], ['a middle one, on Ma', 54, -7], ['a high one, on Ni', 58, -1]] as const) {
    it(`is found for ${who}`, () => expect(best(heard(tanpura(sa, first)))).toBe(sa % 12));
  }
  it('is not taken for Pa when the Pa string is the loudest', () => {
    expect(best(heard(tanpura(50, -5, 0.09)))).toBe(2);
  });
  it('is found between two piano keys', () => {
    for (const cents of [-0.45, 0.45]) { const fit = heard(tanpura(50 + cents, -5)); expect([1, 2, 3].map((pc) => fit[pc]).indexOf(1), `${cents}`).toBe(1); }
  });
  it('is anywhere when nothing is held', () => {
    expect(tanpuraSa(new Float32Array(450), 0)).toEqual(Array(12).fill(1));
  });
});

describe('a voice with no drone', () => {
  // Someone practising alone dwells on Sa for most of the time; none of it is accompaniment.
  for (const [who, sa] of [['a high voice', 60], ['a low voice', 46]] as const) {
    it(`keeps its long Sa (${who})`, () => {
      const notes = [0, 2, 0, 4, 0, 7, 0, 4, 0, 2, 0, -3, 0], sig: Float32Array[] = [];
      for (const n of notes) sig.push(tone(midiHz(sa + n), n === 0 ? 2.2 : 0.7, SR, 0.3));
      const r = analyze(concat(...sig), SR);
      const onSa = Array.from(r.leadCurve.midi).filter((v) => !Number.isNaN(v) && Math.abs((((v - sa) % 12) + 18) % 12 - 6) < 0.5).length;
      expect(onSa / r.leadCurve.midi.length).toBeGreaterThan(0.65);
      expect(readRaga(r, RECORD_MODEL).summary.seconds).toBeGreaterThan(15);
    });
  }
});

describe('the tradition guess', () => {
  const tune = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 62];
  const melody = () => concat(...tune.map((m) => tone(midiHz(m), 0.6, SR, 0.3)));
  const guess = (x: Float32Array) => { const f = analyze(x, SR).features, s = traditionScores(f, x.length / SR); return { ...f, indian: s.indian > s.western }; };

  it('takes a tune over a drone for Indian music', () => {
    const g = guess(overDrone(tune, 0.6, 0));
    expect(g.drone).toBeGreaterThan(0.1);
    expect(g.indian).toBe(true);
  });
  it('takes the same tune over changing chords for Western music', () => {
    const chord = (notes: number[]) => mix(...notes.map((m) => tone(midiHz(m), 2.4, SR, 0.12)));
    const g = guess(mix(melody(), concat(chord([48, 52, 55]), chord([43, 47, 50]), chord([45, 48, 52]), chord([43, 47, 50]))));
    expect(g.accompaniment).toBeGreaterThan(0.2);
    expect(g.indian).toBe(false);
  });
  it('allows for more beside the melody in a 90-second preview than in a whole piece', () => {
    const indian = (seconds: number) => traditionScores({ accompaniment: 0.525, drone: 0.2, triads: 0.5, chordChangeRate: 60 }, seconds).indian;
    expect(indian(90)).toBeGreaterThan(0.5);
    expect(indian(300)).toBeLessThan(0.5);
  });
  it('does not take the hum of a room for a drone', () => {
    const hum = tone(120, tune.length * 0.6, SR, 0.02, [1]);
    expect(guess(mix(melody(), hum)).indian).toBe(false);
  });
  it('does not take the tune by itself for Indian music', () => {
    const g = guess(melody());
    expect(g.accompaniment).toBeLessThan(0.15);
    expect(g.indian).toBe(false);
  });
});

describe('readRaga', () => {
  it('takes the Sa it is given', () => {
    const r = analyze(overDrone([60, 62, 64, 67, 69, 72, 69, 67, 64, 62, 60, 62, 64, 60], 0.5, 0.2), SR);
    expect(readRaga(r, RECORD_MODEL, 7).saPc).toBe(7);
    expect(readRaga(r, RECORD_MODEL).saPc).toBe(0);
  });
});
