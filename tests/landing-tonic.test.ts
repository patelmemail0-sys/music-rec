import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { tonicIndex, westernPitchClass } from '../scripts/landing/tonic.mjs';

// The landing page highlights one label per notation ladder as the tonic. The analyzer lists pitch
// classes ascending from C, so that index must be found from the key, never assumed.
const dataDir = new URL('../landing/data/', import.meta.url);
const recordings = readdirSync(dataDir)
  .filter((f) => f.endsWith('.json') && f !== 'index.json')
  .map((f) => JSON.parse(readFileSync(new URL(f, dataDir), 'utf8')));

describe('westernPitchClass', () => {
  it('reads naturals, sharps and flats', () => {
    expect(westernPitchClass('C')).toBe(0);
    expect(westernPitchClass('F♯')).toBe(6);
    expect(westernPitchClass('B♭')).toBe(10);
    expect(westernPitchClass('C♭')).toBe(11);
    expect(westernPitchClass('Bb')).toBe(10);
    expect(westernPitchClass('Do')).toBeNull();
  });
});

describe('tonicIndex', () => {
  it('finds the key tonic in every landing recording', () => {
    expect(recordings.length).toBeGreaterThan(0);
    for (const d of recordings) {
      const i = tonicIndex(d);
      expect(westernPitchClass(d.pitchClassLabels.western[i]), d.slug).toBe(d.keys[0].tonicPc);
    }
  });

  it('points at Sa, Do and 1 in the relative systems', () => {
    for (const d of recordings) {
      const i = tonicIndex(d);
      expect(d.pitchClassLabels.hindustani[i], d.slug).toBe('S');
      expect(d.pitchClassLabels.carnatic[i], d.slug).toBe('S');
      expect(d.pitchClassLabels.solfege[i], d.slug).toBe('Do');
      expect(d.pitchClassLabels.jianpu[i], d.slug).toBe('1');
    }
  });

  it('refuses a recording whose labels do not contain the tonic', () => {
    expect(() => tonicIndex({ slug: 'x', keys: [{ tonicPc: 1 }], pitchClassLabels: { western: ['C', 'D'] } })).toThrow(/no pitch-class label/);
  });
});
