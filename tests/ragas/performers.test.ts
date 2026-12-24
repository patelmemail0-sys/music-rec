import { describe, expect, it } from 'vitest';
import { FOLDS, dealPerformers, namesIn } from '../../scripts/ragas/performers';

describe('who is heard where', () => {
  it('reads names out of a credit, without titles and accompanists', () => {
    expect(namesIn('Pandit Shivkumar Sharma, Ustad Zakir Hussain & Nandkishor Muley')).toEqual(['shivkumarsharma', 'nandkishormuley']);
    expect(namesIn('Dr. N. Rajam')).toEqual(['nrajam']);
    expect(namesIn('Kaushiki')).toEqual(namesIn('Kaushiki Chakrabarty'));
  });
  it('knows a performer under another spelling or with a title', () => {
    const all = ['Ajoy Chakrabarty', 'Rashid Khan', 'Amir Khan', 'Pt. Hariprasad Chourasiya'], { foldOf } = dealPerformers(all, all);
    expect(foldOf('Pandit Ajoy Chakraborty')).toBe(foldOf('Ajoy Chakrabarty'));
    expect(foldOf('Pandit Hariprasad Chaurasia')).toBe(foldOf('Pt. Hariprasad Chourasiya'));
    expect(foldOf('Ajoy Chakrabarty')).not.toBe(foldOf('Amir Khan'));
  });
  it('gives those who share a test song one group', () => {
    const tested = ['Kishori Amonkar', 'Jasraj', 'Padma Talwalkar & Kishori Amonkar', 'Padma Talwalkar, Pandit Jasraj', 'Nikhil Banerjee'], { foldOf } = dealPerformers(tested, tested);
    expect(foldOf('Jasraj')).toBe(foldOf('Kishori Amonkar'));
    expect(foldOf('Padma Talwalkar')).toBe(foldOf('Jasraj'));
    expect(foldOf('Nikhil Banerjee')).not.toBe(foldOf('Jasraj'));
  });
  it('keeps a song to learn from out of every group with one of its performers', () => {
    const { foldOf, foldsOf } = dealPerformers(['Jasraj', 'Nikhil Banerjee'], ['Jasraj', 'Nikhil Banerjee', 'Jasraj & Nikhil Banerjee']);
    expect(foldOf('Jasraj')).not.toBe(foldOf('Nikhil Banerjee'));
    expect(foldsOf('Jasraj & Nikhil Banerjee').sort()).toEqual([foldOf('Jasraj'), foldOf('Nikhil Banerjee')].sort());
  });
  it('says so when nobody in the credit was heard', () => {
    const { foldOf, foldsOf } = dealPerformers(['Milind Malshe', 'Rashid Khan'], ['Rashid Khan']);
    expect(foldOf('Milind Malshe')).toBeUndefined();
    expect(foldOf('Somebody Else')).toBeUndefined();
    expect(foldsOf('Somebody Else')).toEqual([]);
    expect(foldOf('Rashid Khan')).toBeLessThan(FOLDS);
  });
});
