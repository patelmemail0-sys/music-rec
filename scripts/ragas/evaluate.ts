// Raga identification accuracy on Saraga (known tonic, pitch tracks), with the confusion pairs.
//   bun scripts/ragas/evaluate.ts
import { RAGAS } from '../../src/theory/ragas';
import { DEFAULT_WEIGHTS } from '../../src/theory/ragaFit';
import { ragaSwaras, swaraPc } from '../../src/theory/ragas/schema';
import { PRIOR } from './prior';
import { accuracy, heldOut, loadLabelled, prepare, rank, type Item, type Scored } from './saraga';

const { tracks, skipped } = loadLabelled();
const pct = (v: number) => `${(100 * v).toFixed(0)}%`;
const ragas = new Set(tracks.map((t) => t.answer)), albums = new Set(tracks.map((t) => t.group));
console.log(`${tracks.length} recordings, ${ragas.size} ragas, ${albums.size} albums; ${skipped.length} skipped (raga not in the corpus or no label)`);
console.log(`Guessing the commonest raga would score ${pct(Math.max(...[...ragas].map((r) => tracks.filter((t) => t.answer === r).length)) / tracks.length)}.\n`);

/** What the app did before: which note set covers the histogram best, blind to order. */
function noteSets(items: Item[]): Scored[] {
  const sets = RAGAS.map((r) => new Set(ragaSwaras(r).map(swaraPc)));
  return items.map((x) => {
    const z = sets.map((s) => x.test.hist.reduce((a, v, pc) => a + (s.has(pc) ? v : -v), 0) - 0.04 * [...s].filter((pc) => x.test.hist[pc] < 0.015).length - 0.004 * s.size);
    return { track: x.track, order: z.map((_, i) => i).sort((a, b) => z[b] - z[a]), shares: z };
  });
}

const rows: string[] = [];
let full: Scored[] = [];
for (const [name, seconds] of [['whole recording', undefined], ['3 minutes', 180], ['1 minute', 60]] as const) {
  const items = prepare(tracks, seconds);
  const byRecords = items.map((x) => ({ track: x.track, ...rank(x.base, DEFAULT_WEIGHTS) }));
  const trained = await heldOut(items, PRIOR);
  if (!seconds) full = trained;
  for (const [method, s] of [['note sets (before)', noteSets(items)], ['records only', byRecords], ['records + training, held-out albums', trained]] as const)
    rows.push(`${name.padEnd(16)} ${method.padEnd(36)} top-1 ${pct(accuracy(s)).padStart(4)}   top-3 ${pct(accuracy(s, 3)).padStart(4)}   top-5 ${pct(accuracy(s, 5)).padStart(4)}`);
}
console.log(rows.join('\n'));

const wrong = full.filter((s) => s.order[0] !== s.track.answer);
const pairs = new Map<string, number>();
for (const s of wrong) { const k = `${RAGAS[s.track.answer].name} heard as ${RAGAS[s.order[0]].name}`; pairs.set(k, (pairs.get(k) ?? 0) + 1); }
console.log(`\nConfusions (whole recording, trained, held out): ${wrong.length}`);
for (const [k, n] of [...pairs].sort((a, b) => b[1] - a[1])) console.log(`  ${n}  ${k}`);

// When the engine says "70%", is it right 70% of the time?
console.log('\nStated confidence against how often it was right:');
for (const [lo, hi] of [[0, 0.4], [0.4, 0.7], [0.7, 0.9], [0.9, 1.01]]) {
  const b = full.filter((s) => s.shares[s.order[0]] >= lo && s.shares[s.order[0]] < hi);
  if (b.length) console.log(`  ${pct(lo)} to ${pct(Math.min(1, hi))}: right ${b.filter((s) => s.order[0] === s.track.answer).length} of ${b.length}`);
}
