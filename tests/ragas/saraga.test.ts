// Accuracy on real concerts. The recordings are not in git, so this is skipped, and says so, until they are fetched:
//   node scripts/ragas/fetch-saraga.mjs
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { RAGAS } from '../../src/theory/ragas';
import { ragaSwaras, swaraPc } from '../../src/theory/ragas/schema';
import { DATA, accuracy, heldOut, loadLabelled, prepare, type Scored } from '../../scripts/ragas/saraga';
import { PRIOR } from '../../scripts/ragas/prior';

describe('Saraga Hindustani', () => {
  it.skipIf(!existsSync(join(DATA, 'manifest.json')))('names more concerts correctly than matching note sets does, on albums it never saw', () => {
    const items = prepare(loadLabelled().tracks);
    expect(items.length).toBeGreaterThan(40);
    const sets = RAGAS.map((r) => new Set(ragaSwaras(r).map(swaraPc)));
    const byNotes: Scored[] = items.map(({ track, test }) => {
      const shares = sets.map((s) => test.hist.reduce((a, v, pc) => a + (s.has(pc) ? v : -v), 0) - 0.004 * s.size);
      return { track, shares, order: shares.map((_, i) => i).sort((a, b) => shares[b] - shares[a]) };
    });
    expect(accuracy(heldOut(items, PRIOR))).toBeGreaterThan(accuracy(byNotes));
  }, 300_000);
});
