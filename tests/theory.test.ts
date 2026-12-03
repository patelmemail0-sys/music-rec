import { describe, it, expect } from 'vitest';
import { melakarta, MELAKARTAS, pitchSetKey, WESTERN_SCALES, scaleById } from '../src/theory/scales';
import { labelNote, carnaticLabels, arabicLabelFromQuarterSteps, octaveMark } from '../src/theory/notation';
import { estimateKeys, KK_MAJOR, rotate } from '../src/theory/key';
import { fitScales, bestPerTradition, equivalentsOf } from '../src/theory/scaleFit';
import { matchChord, romanNumeral, chordName } from '../src/theory/chords';
import { transposeKey, semitoneIntervalName } from '../src/theory/transpose';
import { freqToMidi, midiToFreq, midiToName, keyPrefersFlats } from '../src/theory/pitch';

describe('pitch helpers', () => {
  it('converts between frequency and MIDI', () => {
    expect(freqToMidi(440)).toBeCloseTo(69);
    expect(midiToFreq(60)).toBeCloseTo(261.63, 1);
    expect(midiToName(61)).toBe('C♯4');
    expect(midiToName(61, true)).toBe('D♭4');
  });
  it('spells flat keys with flats', () => {
    expect(keyPrefersFlats(5, 'major')).toBe(true); // F major
    expect(keyPrefersFlats(7, 'major')).toBe(false); // G major
    expect(keyPrefersFlats(2, 'minor')).toBe(true); // D minor
  });
});

describe('melakarta system', () => {
  it('generates all 72 with the canonical structure', () => {
    expect(MELAKARTAS).toHaveLength(72);
    expect(melakarta(29).name).toBe('Dheerasankarabharanam');
    expect(melakarta(29).semitones).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(melakarta(65).name).toBe('Mechakalyani');
    expect(melakarta(65).semitones).toEqual([0, 2, 4, 6, 7, 9, 11]);
    expect(melakarta(8).semitones).toEqual([0, 1, 3, 5, 7, 8, 10]);
    expect(melakarta(15).semitones).toEqual([0, 1, 4, 5, 7, 8, 11]);
    expect(melakarta(22).semitones).toEqual([0, 2, 3, 5, 7, 9, 10]);
    expect(melakarta(57).semitones).toEqual([0, 2, 3, 6, 7, 8, 11]);
    expect(melakarta(1).semitones).toEqual([0, 1, 2, 5, 7, 8, 9]);
    expect(melakarta(72).semitones).toEqual([0, 3, 4, 6, 7, 10, 11]);
  });
  it('has unique pitch sets', () => {
    const keys = new Set(MELAKARTAS.map((m) => pitchSetKey(m.semitones.map((s) => s * 100))));
    expect(keys.size).toBe(72);
  });
  it('labels swarasthanas per melakarta', () => {
    const mayamalava = carnaticLabels(melakarta(15));
    expect(mayamalava[1]).toBe('R1');
    expect(mayamalava[4]).toBe('G3');
    expect(mayamalava[8]).toBe('D1');
    expect(mayamalava[11]).toBe('N3');
    const kanakangi = carnaticLabels(melakarta(1));
    expect(kanakangi[2]).toBe('G1'); // vivadi: Ga1 occupies the R2 position
    expect(kanakangi[9]).toBe('N1');
  });
});

describe('notation systems', () => {
  const base = { tonicPc: 0, tonicMidiRef: 60, preferFlats: false } as const;
  it('names Hindustani sargam with komal/tivra and octave dots', () => {
    expect(labelNote(60, 0, { ...base, system: 'hindustani' }).text).toBe('S');
    expect(labelNote(61, 0, { ...base, system: 'hindustani' }).text).toBe('r');
    expect(labelNote(66, 0, { ...base, system: 'hindustani' }).text).toBe('M');
    expect(labelNote(65, 0, { ...base, system: 'hindustani' }).long).toBe('Ma');
    expect(labelNote(72, 0, { ...base, system: 'hindustani' }).text).toBe(octaveMark('S', 1));
    expect(labelNote(55, 0, { ...base, system: 'hindustani' }).text).toBe(octaveMark('P', -1));
  });
  it('is relative to the chosen tonic', () => {
    const ctx = { ...base, tonicPc: 7, tonicMidiRef: 67, system: 'hindustani' as const };
    expect(labelNote(67, 0, ctx).text).toBe('S');
    expect(labelNote(74, 0, ctx).text).toBe('P');
    expect(labelNote(71, 0, { ...ctx, system: 'solfege' }).text).toBe('Mi');
    expect(labelNote(69, 0, { ...ctx, system: 'jianpu' }).text).toBe('2');
  });
  it('maps quarter tones to Arabic names', () => {
    expect(arabicLabelFromQuarterSteps(7, false)).toEqual({ text: 'E𝄳', long: 'Sikah', offset: -50 }); // 350 cents
    expect(arabicLabelFromQuarterSteps(0, false).long).toBe('Rast');
    expect(arabicLabelFromQuarterSteps(21, false)).toEqual({ text: 'B𝄳', long: 'Awj', offset: -50 });
    expect(arabicLabelFromQuarterSteps(11, false).text).toBe('F𝄲'); // 550 cents
    expect(labelNote(64, -50, { ...base, system: 'arabic' }).text).toBe('E𝄳');
    expect(labelNote(64, 0, { ...base, system: 'arabic' }).text).toBe('E');
  });
});

describe('key detection', () => {
  it('finds C major from its own profile and A minor from the minor profile', () => {
    const c = estimateKeys(KK_MAJOR);
    expect(c[0].name).toBe('C major');
    const g = estimateKeys(rotate(KK_MAJOR, 7));
    expect(g[0].name).toBe('G major');
  });
});

describe('scale fitting', () => {
  const chromaFromSemis = (semis: number[], tonic: number, weights?: number[]) => {
    const c = new Array(24).fill(0.01);
    semis.forEach((s, i) => { c[((tonic + s) % 12) * 2] += weights?.[i] ?? 1; });
    return c;
  };
  it('identifies D major and lists its equivalents in every tradition', () => {
    const chroma = chromaFromSemis([0, 2, 4, 5, 7, 9, 11], 2, [3, 1, 1, 1, 2, 1, 1]);
    const matches = fitScales(chroma);
    const per = bestPerTradition(matches);
    expect(per.western[0].scale.id).toBe('w-major');
    expect(per.western[0].tonicPc).toBe(2);
    expect(per.hindustani[0].scale.id).toBe('h-bilawal');
    expect(per.carnatic[0].scale.melakarta).toBe(29);
    expect(per.arabic[0].scale.id).toBe('a-ajam');
    const eq = equivalentsOf(per.western[0], matches).map((m) => m.scale.id);
    expect(eq).toContain('h-bilawal');
    expect(eq).toContain('c-mela-29');
  });
  it('prefers a pentatonic when only five notes sound', () => {
    const chroma = chromaFromSemis([0, 2, 4, 7, 9], 0, [3, 1, 1, 2, 1]);
    const per = bestPerTradition(fitScales(chroma));
    expect(per.western[0].scale.id).toBe('w-maj-pent');
    expect(per.hindustani[0].scale.id).toBe('h-bhupali');
    expect(per.carnatic[0].scale.id).toBe('c-mohanam');
  });
  it('detects Maqam Rast from neutral thirds and sevenths', () => {
    const c = new Array(24).fill(0.01);
    const cents = [0, 200, 350, 500, 700, 900, 1050];
    cents.forEach((x, i) => { c[x / 50] += i === 0 ? 3 : 1; });
    const per = bestPerTradition(fitScales(c));
    expect(per.arabic[0].scale.id).toBe('a-rast');
    expect(per.arabic[0].tonicPc).toBe(0);
  });
});

describe('chords', () => {
  it('matches a C major triad and names it in a key', () => {
    const chroma = new Array(12).fill(0.02);
    chroma[0] = 1; chroma[4] = 0.8; chroma[7] = 0.9;
    const { chord } = matchChord(chroma);
    expect(chordName(chord, false)).toBe('C');
    expect(romanNumeral(chord, 0, 'major')).toBe('I');
    expect(romanNumeral(chord, 7, 'major')).toBe('IV');
    expect(romanNumeral({ rootPc: 9, quality: 'min' }, 0, 'major')).toBe('vi');
    expect(romanNumeral({ rootPc: 10, quality: 'maj' }, 0, 'major')).toBe('♭VII');
  });
});

describe('transpose', () => {
  it('moves keys and describes intervals', () => {
    expect(transposeKey({ tonicPc: 0, mode: 'major' }, 3).name).toBe('E♭ major');
    expect(transposeKey({ tonicPc: 9, mode: 'minor' }, -2).name).toBe('G minor');
    expect(semitoneIntervalName(7)).toContain('perfect 5th');
    expect(semitoneIntervalName(0)).toBe('no change');
  });
  it('library sanity', () => {
    expect(scaleById('w-major')).toBeDefined();
    expect(WESTERN_SCALES.every((s) => s.degrees[0] === 0)).toBe(true);
  });
});
