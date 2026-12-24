/** The raga model the app runs: the written records, and what recorded performances of 30 of the ragas sound like. */
import { RECORD_MODEL, type RagaModel } from '../ragaFit';
import { readMelodies, type MelodiesFile } from '../ragaMelody';
import file from './melodies.json';

/** Surer than the records alone, because the recordings settle much of the doubt. */
export const modelFrom = (melodies: MelodiesFile): RagaModel => ({ ...RECORD_MODEL, sureness: 1, melodies: readMelodies(melodies) });
export const MELODIES = file as MelodiesFile;
export const RAGA_MODEL = modelFrom(MELODIES);
