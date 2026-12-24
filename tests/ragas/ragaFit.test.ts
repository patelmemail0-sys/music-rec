import { describe, it, expect } from 'vitest';
import { RAGAS, ragaById } from '../../src/theory/ragas';
import type { Raga } from '../../src/theory/ragas/schema';
import { RECORD_GRAMMARS, RECORD_MODEL, confidenceOf, dronePresence, evidenceFor, fitRagas, phraseEvidence, rankRagas, summarizeMelody } from '../../src/theory/ragaFit';
import { segmentSwaras } from '../../src/audio/swara';
import { traditionScores } from '../../src/audio/features';
import { sing } from './sing';

const raga = (id: string): Raga => { const r = ragaById(id); if (!r) throw new Error(`no raga ${id}`); return r; };
const performance = (r: Raga) => [r.pakad[0], r.aroha, r.avaroha, ...r.pakad, ...r.chalan, r.pakad[0]];
const names = (phrases: string[], saPc = 0) => fitRagas(sing(phrases, { sa: 60 + saPc }), { saPc }).matches.map((m) => m.raga.id);
const summary = (phrases: string[]) => summarizeMelody(segmentSwaras(sing(phrases), 60));

describe('telling apart ragas that share every note', () => {
  // The lines below are written for this test, not copied from the records, so they check the reasoning and not the lookup.
  it('Bhupali: home on Ga, dipping to the low Dha', () => {
    expect(names(['S R G- , R G-', 'G P G- , R S', 'S D. S R G-', 'G P D P G-', 'R G R S D. S R G-', 'P G- R S'])[0]).toBe('bhupali');
  });
  it('Deshkar: high, home on Dha, Re only in passing', () => {
    expect(names(["P D- , P D-", "G P D- , S' D-", "D S' D- P", 'G P D P , G P D-', "P D S' R' S' D-", 'D P , G P G R S'])[0]).toBe('deshkar');
  });
  it('Marwa rests on Re and Dha, Puriya on Ga and Ni', () => {
    expect(names(['D. N. r- , D. N. r-', 'r G M D-', 'M D- , M G r-', "D N D- , M G r-", 'G r- , D. r-', 'G M G r , S'])[0]).toBe('marwa');
    expect(names(['N. r G- , r G-', 'G M G-', 'N. D. N.- , r G-', 'M D N- , M G-', 'N. r S , N. r G-', 'M G- , r S'])[0]).toBe('puriya');
  });
  it('Todi dwells on Re and Ga, Multani jumps over Re', () => {
    expect(names(['S r g- , r g-', 'r g r- S', 'g M d- , M g-', 'r g- , r g r S', 'M d N d- P , M g-', 'd. N. S r g-'])[0]).toBe('miyan-ki-todi');
    expect(names(['N. S g M P-', 'g M P- , M P-', "M P N- S'", 'N d P-', 'P M g- , M g r S', 'N. S g- , M P-'])[0]).toBe('multani');
  });
  it('Shuddha Kalyan slides down to Ga and Re, Yaman walks through Ni and tivra Ma', () => {
    expect(names(['S R G- , R S', 'S R G P /R- S', "G P D S'-", "S' /D P-", 'P /G R- S', 'N. /D. P. , S-', 'G R S'])[0]).toBe('shuddha-kalyan');
    expect(names(['N. R G- , M G-', 'G M D N-', 'N D P- , M P-', 'M G R- , G R', "M D N S'- , N D P", 'P M G- R- , N. R S'])[0]).toBe('yaman');
  });
});

describe('the corpus as a whole', () => {
  // Circular on purpose: this proves only that no two records describe the same thing.
  it('recognises every raga from its own phrases', () => {
    for (const r of RAGAS) expect(names(performance(r))[0], r.name).toBe(r.id);
  });
  it('finds Sa from the melody and a drone', () => {
    for (const r of RAGAS) for (const sa of [0, 5]) {
      const drone = Array.from({ length: 12 }, (_, pc) => (pc === sa ? 0.3 : pc === (sa + 7) % 12 ? 0.2 : 0.05));
      const fit = fitRagas(sing(performance(r), { sa: 60 + sa }), { drone });
      expect([fit.saPc, fit.matches[0].raga.id], r.name).toEqual([sa, r.id]);
    }
  });
});

describe('evidence', () => {
  it('reports phrases with the time they were sung', () => {
    const m = summary(['S R G', 'S D. S R G-', 'P D P', 'S D. S R G-']);
    const hit = evidenceFor(m, raga('bhupali')).phrases.find((p) => p.text === 'S D. S R G-');
    expect(hit).toMatchObject({ count: 2, signature: true });
    expect(hit!.at[0][0]).toBeGreaterThan(1);
    expect(hit!.at[1][0]).toBeGreaterThan(hit!.at[0][1]);
  });
  it('hears a phrase in another octave', () => {
    expect(evidenceFor(summary(["S' D S' R' G'-"]), raga('bhupali')).phrases.map((p) => p.text)).toContain('S D. S R G-');
  });
  it('names the notes that break the rules, and which way the melody was going', () => {
    const up = evidenceFor(summary(['S R g m P D n S']), raga('bhimpalasi')).breaks;
    expect(up).toContainEqual({ swara: 'R', when: 'rising', count: 1 });
    expect(up).toContainEqual({ swara: 'D', when: 'rising', count: 1 });
    expect(evidenceFor(summary(['S R G M P']), raga('bhupali')).breaks).toContainEqual({ swara: 'M', when: 'foreign', count: 1 });
    expect(evidenceFor(summary(['S R G P D P G R S']), raga('bhupali'))).toMatchObject({ breaks: [], ruleFit: 1 });
  });
  it('does not count notes allowed only in passing as following the ascent and descent', () => {
    // Bhairavi admits all twelve notes, so a major scale breaks no rule. It still is not Bhairavi's scale.
    const ev = evidenceFor(summary(["S R G m P D N S' N D P m G R S"]), raga('bhairavi'));
    expect(ev.breaks).toEqual([]);
    expect(ev.passingShare).toBeGreaterThan(0.4);
    expect(ev.ruleFit + ev.passingShare).toBeCloseTo(1);
  });
  it('ranks the note held longest as the main resting note', () => {
    expect(evidenceFor(summary(['S R G---', 'P G---', 'R S-']), raga('bhupali')).resting[0]).toMatchObject({ swara: 'G', role: 'vadi' });
  });
});

describe('knowing when not to claim a raga', () => {
  it('says nothing about a few seconds of melody', () => {
    expect(fitRagas(sing(['S R G']), { saPc: 0 }).matches).toEqual([]);
    expect(fitRagas({ times: new Float32Array(), midi: new Float32Array() }).matches).toEqual([]);
  });
  // Opening of Ode to Joy in Sa = tonic. It fits several ragas' notes and none of their ways of moving.
  const ode = ['G G m P', 'P m G R', 'S S R G', 'G R R-', 'G G m P', 'P m G R', 'S S R G', 'R S S-'];
  it('does not call a Western tune a clear match', () => {
    const fit = fitRagas(sing(ode), { saPc: 0 });
    expect(confidenceOf(fit.matches[0])).not.toBe('clear');
    expect(phraseEvidence(fit, RECORD_MODEL)).toBe(0);
  });
  // A harmonic minor tune has Kirwani's notes, and so contains every straight run along them. That is not Kirwani.
  it('does not take runs along a scale for the phrases of a raga', () => {
    const fit = fitRagas(sing(["S R g m P", "P d N S'", "S' N d P", 'P m g R S', 'S R g m P', 'N. S R g', 'g m P d', 'N d P m', 'g R S']), { saPc: 0 });
    expect(fit.matches[0].raga.id).toBe('kirwani');
    expect(evidenceFor(fit.summary, raga('kirwani')).phrases.every((p) => p.run)).toBe(true);
    expect(confidenceOf(fit.matches[0])).toBe('tentative');
    expect(phraseEvidence(fit, RECORD_MODEL)).toBe(0);
  });
  it('still calls every raga clear from its own phrases', () => {
    for (const r of RAGAS) expect(confidenceOf(rankRagas(summary(performance(r)), RECORD_MODEL)[0]), r.name).toBe('clear');
  });
  it('needs heard phrases, however far ahead the top raga is', () => {
    const [top] = rankRagas(summary(performance(raga('yaman'))), RECORD_MODEL);
    expect(confidenceOf(top)).toBe('clear');
    expect(confidenceOf({ ...top, share: 0.99, telling: 0 })).toBe('tentative');
    expect(confidenceOf({ ...top, share: 0.5 })).toBe('likely');
    expect(confidenceOf({ ...top, share: 0.2 })).toBe('tentative');
  });
  it('lets raga phrases, and nothing less, tip the tradition guess', () => {
    const features = { glideIndex: 0.02, chordChangeRate: 68, triadicity: 0.8, droneIndex: 0.6 } as Parameters<typeof traditionScores>[0];
    const fit = fitRagas(sing(performance(raga('yaman'))), { saPc: 0 });
    const before = traditionScores(features, 0), after = traditionScores(features, 0, phraseEvidence(fit, RECORD_MODEL));
    expect(before.western).toBeGreaterThan(before.indian);
    expect(after.indian).toBeGreaterThan(after.western);
    expect(after.indian + after.western).toBeCloseTo(1);
  });
});

describe('scores', () => {
  it('shares add up to one and are sorted', () => {
    const m = rankRagas(summary(performance(raga('des'))), RECORD_MODEL);
    expect(m).toHaveLength(RAGAS.length);
    expect(m.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1);
    for (let i = 1; i < m.length; i++) expect(m[i - 1].score).toBeGreaterThanOrEqual(m[i].score);
  });
  it('every grammar is a set of proper distributions', () => {
    for (const g of RECORD_GRAMMARS) {
      expect(g.hist.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      expect(g.rests.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      for (let a = 0; a < 12; a++) expect(g.steps.slice(a * 24, a * 24 + 24).reduce((x, y) => x + y, 0), `${g.raga.id} from ${a}`).toBeCloseTo(1);
      expect(Math.min(...g.hist, ...g.rests, ...g.steps)).toBeGreaterThan(0);
    }
  });
});

describe('dronePresence', () => {
  it('finds the note that never stops under a moving melody', () => {
    const frames = 1200, data = new Float32Array(frames * 12);
    for (let f = 0; f < frames; f++) {
      data[f * 12 + 2] = 0.4; data[f * 12 + 9] = 0.25;
      data[f * 12 + [4, 6, 7, 11][Math.floor(f / 30) % 4]] += 1;
    }
    const d = dronePresence({ frames, data });
    expect(d.indexOf(Math.max(...d))).toBe(2);
    expect(d[4]).toBeLessThan(0.02);
  });
});
