import { describe, it, expect } from 'vitest';
import { RAGAS, ragaById, ragaByName } from '../../src/theory/ragas';
import { absentDegrees, arohaSwaras, avarohaSwaras, isVakra, jatiOf, parentSwaras, parsePhrase, praharOfHour, ragaSwaras, validateRaga, varjit, type Raga } from '../../src/theory/ragas/schema';

const ids = new Set(RAGAS.map((r) => r.id));
const raga = (id: string): Raga => { const r = ragaById(id); if (!r) throw new Error(`no raga ${id}`); return r; };

describe('phrase notation', () => {
  it('reads octaves, holds, breaths and ornaments', () => {
    const [ni, re, dha, ga] = parsePhrase('N. R- , (N)D~ /G');
    expect(ni).toMatchObject({ swara: 'N', semi: -1, hold: 0 });
    expect(re).toMatchObject({ semi: 2, hold: 1, breath: true });
    expect(dha).toMatchObject({ semi: 9, kan: 'N', andolan: true });
    expect(ga).toMatchObject({ semi: 4, meend: true });
    expect(parsePhrase("S' r''").map((n) => n.semi)).toEqual([12, 25]);
  });
  it('refuses what it cannot read', () => {
    expect(() => parsePhrase('S X G')).toThrow(/cannot read "X"/);
    expect(() => parsePhrase(', S')).toThrow(/starts with a breath/);
    expect(() => parsePhrase('/S R')).toThrow(/glide needs a note/);
  });
});

describe('raga records', () => {
  it('has the agreed size, with unique ids and names', () => {
    expect(RAGAS.length).toBeGreaterThanOrEqual(40);
    expect(ids.size).toBe(RAGAS.length);
    const names = RAGAS.flatMap((r) => [r.name, ...(r.aliases ?? [])].map((n) => n.toLowerCase()));
    expect(new Set(names).size).toBe(names.length);
  });
  it.each(RAGAS.map((r) => [r.name, r] as const))('%s satisfies the schema and its thaat', (_, r) => {
    expect(validateRaga(r, ids)).toEqual([]);
  });
  it('covers all ten thaats', () => {
    expect(new Set(RAGAS.map((r) => r.thaat).filter(Boolean)).size).toBe(10);
  });
  it('explains look-alikes in both directions when both ragas share every note', () => {
    const key = (r: Raga) => ragaSwaras(r).join('');
    for (const a of RAGAS) for (const b of RAGAS) {
      if (a.id === b.id || key(a) !== key(b)) continue;
      expect(a.confusables.map((c) => c.id), `${a.name} should mention ${b.name}`).toContain(b.id);
    }
  });
  it('finds ragas by the spellings people use', () => {
    for (const [said, id] of [['Raag Bhoopali', 'bhupali'], ['Bhoop', 'bhupali'], ['Raga Yaman', 'yaman'], ['Mian ki Malhar', 'miyan-malhar'], ['Todi', 'miyan-ki-todi'], ['Darbari', 'darbari']]) {
      expect(ragaByName(said)?.id, said).toBe(id);
    }
    expect(ragaByName('Not a raga')).toBeUndefined();
  });
});

// Every rule is shown a record that breaks it, so a validator that always says yes cannot pass.
describe('the validator catches', () => {
  const y = raga('yaman');
  const cases: Array<[string, Partial<Raga>, RegExp]> = [
    ['a note outside the thaat', { avaroha: "S' n D P M G R S" }, /outside the parent scale/],
    ['an exception that is declared but not used', { outsideThaat: ['m'] }, /outside the parent scale/],
    ['a vadi the raga lacks', { vadi: 'g' }, /vadi g is not in the raga/],
    ['a dominant pair that is not a fourth or fifth apart', { vadi: 'G', samvadi: 'R' }, /fourth or fifth/],
    ['a resting note the raga lacks', { nyas: ['g'] }, /resting notes/],
    ['a weak note that is also a resting note', { weak: ['P'] }, /weak notes/],
    ['a phrase with a foreign note', { pakad: ['N. R g-'] }, /uses a note the raga does not have/],
    ['a missing octave mark', { pakad: ['D N S G-'] }, /octave mark is probably missing/],
    ['a phrase of two notes', { chalan: ['G R'] }, /too short/],
    ['an unreadable phrase', { pakad: ['N. R Q'] }, /cannot read/],
    ['an ascent that stops early', { aroha: 'N. R G M D N' }, /ascent must end/],
    ['a descent that stops early', { avaroha: "S' N D P M G R" }, /descent must end/],
    ['a look-alike that does not exist', { confusables: [{ id: 'nope', name: 'Nope', tell: 'A long enough explanation.' }] }, /unknown/],
    ['a look-alike without an explanation', { confusables: [{ id: 'bihag', name: 'Bihag', tell: 'differs' }] }, /needs an explanation/],
    ['the same look-alike twice', { confusables: [y.confusables[0], y.confusables[0]] }, /twice/],
    ['no look-alikes', { confusables: [] }, /at least one look-alike/],
    ['no time of day', { prahar: [] }, /time of day/],
    ['no parent scale', { thaat: null }, /melakarta/],
  ];
  it.each(cases)('%s', (_, change, message) => {
    expect(validateRaga({ ...y, ...change }, ids).join('\n')).toMatch(message);
  });
});

describe('facts worked out from the records', () => {
  it('counts notes up and down', () => {
    expect([jatiOf(arohaSwaras(raga('bhimpalasi'))), jatiOf(avarohaSwaras(raga('bhimpalasi')))]).toEqual(['audav', 'sampurna']);
    expect(jatiOf(arohaSwaras(raga('bhupali')))).toBe('audav');
    // Two forms of Ma are one degree.
    expect(jatiOf(ragaSwaras(raga('lalit')))).toBe('shadav');
  });
  it('names what is left out', () => {
    expect(absentDegrees(raga('bhupali'))).toEqual(['Ma', 'Ni']);
    expect(absentDegrees(raga('marwa'))).toEqual(['Pa']);
    expect(varjit(raga('bhimpalasi'))).toEqual({ aroha: ['R', 'D'], avaroha: [] });
    expect(varjit(raga('des')).aroha).toEqual(['G', 'D', 'n']);
  });
  it('recognises a line that doubles back', () => {
    expect(isVakra(raga('bhupali').aroha, 'up')).toBe(false);
    expect(isVakra(raga('tilak-kamod').aroha, 'up')).toBe(true);
    expect(isVakra(raga('darbari').avaroha, 'down')).toBe(true);
  });
  it('takes the parent scale of borrowed ragas from their melakarta', () => {
    expect(parentSwaras(raga('kirwani')).join('')).toBe('SRgmPdN');
    expect(parentSwaras(raga('charukeshi')).join('')).toBe('SRGmPdn');
  });
  it('splits the day into eight parts starting at 6 am', () => {
    expect([6, 8, 9, 17, 18, 23, 0, 3, 5].map(praharOfHour)).toEqual([1, 1, 2, 4, 5, 6, 7, 8, 8]);
  });
});
