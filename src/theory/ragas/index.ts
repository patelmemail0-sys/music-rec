/** The raga corpus: one record per raga, grouped by thaat. See SOURCES.md for where the facts come from. */
import type { Raga } from './schema';
import { KALYAN } from './kalyan';
import { BILAWAL } from './bilawal';
import { KHAMAJ } from './khamaj';
import { KAFI } from './kafi';
import { ASAVARI } from './asavari';
import { BHAIRAVI } from './bhairavi';
import { BHAIRAV } from './bhairav';
import { MARWA } from './marwa';
import { POORVI } from './poorvi';
import { TODI } from './todi';
import { BORROWED } from './borrowed';

export const RAGAS: readonly Raga[] = [
  ...KALYAN, ...BILAWAL, ...KHAMAJ, ...KAFI, ...ASAVARI, ...BHAIRAVI, ...BHAIRAV, ...MARWA, ...POORVI, ...TODI, ...BORROWED,
];

const byId = new Map(RAGAS.map((r) => [r.id, r]));
export const ragaById = (id: string): Raga | undefined => byId.get(id);

/** "Bhoop", "bhoopali" and "Bhupali" all find the same record. */
const key = (name: string) => name.toLowerCase().replace(/^ra+ga?\s+/, '').replace(/[^a-z]/g, '');
const byName = new Map(RAGAS.flatMap((r) => [r.name, ...(r.aliases ?? [])].map((n) => [key(n), r] as const)));
export const ragaByName = (name: string): Raga | undefined => byName.get(key(name));
