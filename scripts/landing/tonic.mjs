// The landing data lists each recording's scale pitch classes ascending from C (scalePitchClasses in
// src/theory/scaleFit.ts), so the tonic is not at a fixed position in pitchClassLabels. Find it from
// the key's pitch class instead of assuming a slot.
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Pitch class (0–11) of a Western note label such as "F♯", "B♭" or "C"; null when the label is not one. */
export function westernPitchClass(label) {
  const m = /^([A-G])([♯#]*)([♭b]*)$/u.exec(String(label));
  if (!m) return null;
  return (((LETTER_PC[m[1]] + m[2].length - m[3].length) % 12) + 12) % 12;
}

/**
 * Index of the tonic in a recording's pitchClassLabels. Every notation system lists the same pitch
 * classes in the same order, so one index serves them all. Throws when no label matches the key's
 * tonic: a silent miss is how the ladder came to highlight the wrong note.
 */
export function tonicIndex(d) {
  const tonicPc = d.keys?.[0]?.tonicPc;
  const western = d.pitchClassLabels?.western ?? [];
  const i = western.findIndex((l) => westernPitchClass(l) === tonicPc);
  if (i < 0) throw new Error(`${d.slug ?? 'recording'}: no pitch-class label matches the key tonic ${tonicPc} in ${JSON.stringify(western)}`);
  return i;
}
