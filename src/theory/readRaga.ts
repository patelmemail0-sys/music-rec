/** From an analysed recording to a raga, the one way the app, the tests and the evaluation all do it. */
import type { AnalysisResult } from '../audio/types';
import { dronePresence, fitRagas, type RagaFit, type RagaModel } from './ragaFit';

export type Heard = Pick<AnalysisResult, 'leadCurve' | 'chromagram' | 'keys'>;

/**
 * Without `saPc`, Sa is where the melody, the drone and the key finder best agree. Whether the recording was judged Western
 * or Indian plays no part: on concerts that guess is nearly always wrong.
 */
export function readRaga(r: Heard, model: RagaModel, saPc?: number): RagaFit {
  if (saPc !== undefined) return fitRagas(r.leadCurve, { saPc, model });
  const key = Array.from({ length: 12 }, (_, pc) => Math.max(...r.keys.filter((k) => k.tonicPc === pc).map((k) => k.correlation)));
  return fitRagas(r.leadCurve, { drone: dronePresence(r.chromagram), key, model });
}
