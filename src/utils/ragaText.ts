import { parsePhrase } from '../theory/ragas/schema';
import { octaveMark } from '../theory/notation';
import { confidenceOf, type Confidence, type RagaMatch } from '../theory/ragaFit';

/** A phrase as a reader of sargam expects it: octave dots, a dash per hold, commas for breaths. */
export function sargam(phrase: string): string {
  return parsePhrase(phrase).map((n) => octaveMark(n.swara, Math.floor(n.semi / 12)) + ' –'.repeat(n.hold) + (n.breath ? ',' : '')).join(' ');
}

const CONFIDENCE: Record<Confidence, string> = { clear: 'clear match', likely: 'likely', tentative: 'nearest match, not certain', unclear: 'closest, but a weak match' };
export const confidenceWord = (m: RagaMatch) => CONFIDENCE[confidenceOf(m)];
