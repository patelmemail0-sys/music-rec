import { describe, it, expect } from 'vitest';
import { segmentSwaras } from '../../src/audio/swara';
import type { PitchCurve } from '../../src/audio/types';
import { sing } from './sing';

const semis = (c: PitchCurve, sa = 60) => segmentSwaras(c, sa).map((n) => n.semi);

describe('segmentSwaras', () => {
  it('reads plain notes with vibrato', () => {
    expect(semis(sing(['S R G P D']))).toEqual([0, 2, 4, 7, 9]);
    expect(semis(sing(['S R G P D'], { vibrato: 0.35 }))).toEqual([0, 2, 4, 7, 9]);
  });
  it('follows Sa wherever it is', () => {
    expect(semis(sing(['N. S r g'], { sa: 55 }), 55)).toEqual([-1, 0, 1, 3]);
  });
  it('hears a slide as movement, not as the notes it crosses', () => {
    const notes = segmentSwaras(sing(['P- /R-']), 60);
    expect(notes.map((n) => n.semi)).toEqual([7, 2]);
    expect(notes.map((n) => n.glide)).toEqual([false, true]);
  });
  it('does not call an ordinary step a slide', () => {
    expect(segmentSwaras(sing(['S R G P']), 60).some((n) => n.glide)).toBe(false);
  });
  it('keeps the silence before a note', () => {
    const [, second] = segmentSwaras(sing(['S- , P-']), 60);
    expect(second.rest).toBeGreaterThan(0.3);
  });
  it('returns nothing for silence', () => {
    expect(segmentSwaras({ times: Float32Array.of(0, 0.02, 0.04), midi: Float32Array.of(NaN, NaN, NaN) }, 60)).toEqual([]);
    expect(segmentSwaras({ times: new Float32Array(), midi: new Float32Array() }, 60)).toEqual([]);
  });
});
