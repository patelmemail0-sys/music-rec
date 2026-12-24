/** The raga model the app runs: the written records, adjusted by learned.json when that file is present. */
import { modelFrom, type Learned } from '../ragaLearn';

const files = import.meta.glob<Learned>('./learned.json', { eager: true, import: 'default' });
export const LEARNED: Learned | null = Object.values(files)[0] ?? null;
export const RAGA_MODEL = modelFrom(LEARNED);
