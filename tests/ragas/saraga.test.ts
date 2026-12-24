// Accuracy on real concerts. The recordings are not in git, so this is skipped, and says so, until all are fetched:
//   node scripts/ragas/fetch-saraga.mjs
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAGAS } from '../../src/theory/ragas';
import { RECORD_MODEL, rankRagas } from '../../src/theory/ragaFit';
import { DATA, loadLabelled, noteSetScores, summarize } from '../../scripts/ragas/saraga';

// A download that stopped halfway is not a fair sample, so all 108 recordings have to be there.
const manifest = join(DATA, 'manifest.json'), complete = existsSync(manifest) && JSON.parse(readFileSync(manifest, 'utf8')).length >= 108;

describe('Saraga Hindustani', () => {
  it.skipIf(!complete)('names concerts correctly far more often than matching note sets does', () => {
    const { tracks } = loadLabelled();
    expect(tracks.length).toBeGreaterThan(40);
    let engine = 0, noteSets = 0;
    for (const t of tracks) {
      const m = summarize(t), z = noteSetScores(m.hist);
      if (rankRagas(m, RECORD_MODEL)[0].raga === RAGAS[t.answer]) engine++;
      if (z.indexOf(Math.max(...z)) === t.answer) noteSets++;
    }
    // First measured on 2026-12-23: 53 of 64, against 33 for note sets (whole recordings). A drop below three in four means a change broke something.
    expect(engine / tracks.length).toBeGreaterThan(0.75);
    expect(engine).toBeGreaterThan(noteSets + 10);
  }, 60_000);
});
