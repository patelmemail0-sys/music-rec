// Raga identification accuracy on Saraga (known tonic, pitch tracks), with the confusion pairs.
//   bun scripts/ragas/evaluate.ts
import { RAGAS } from '../../src/theory/ragas';
import { DEFAULT_WEIGHTS, RECORD_MODEL, confidenceOf, rankRagas } from '../../src/theory/ragaFit';
import { PRIOR } from './prior';
import { accuracy, heldOut, loadLabelled, noteSetScores, prepare, rank, type Item, type Scored } from './saraga';

const { tracks, skipped } = loadLabelled();
const pct = (v: number) => `${(100 * v).toFixed(0)}%`;
const ragas = new Set(tracks.map((t) => t.answer)), albums = new Set(tracks.map((t) => t.group));
console.log(`${tracks.length} recordings, ${ragas.size} ragas, ${albums.size} albums; ${skipped.length} skipped (raga not in the corpus or no label)`);
console.log(`Guessing the commonest raga would score ${pct(Math.max(...[...ragas].map((r) => tracks.filter((t) => t.answer === r).length)) / tracks.length)}.\n`);

function noteSets(items: Item[]): Scored[] {
  return items.map((x) => {
    const z = noteSetScores(x.test.hist);
    return { track: x.track, order: z.map((_, i) => i).sort((a, b) => z[b] - z[a]), shares: z };
  });
}

const rows: string[] = [];
let shipped: Scored[] = [], whole: Item[] = [];
for (const [name, seconds] of [['whole recording', undefined], ['10 minutes', 600], ['3 minutes', 180], ['1 minute', 60]] as const) {
  const items = prepare(tracks, seconds);
  const byRecords = items.map((x) => ({ track: x.track, ...rank(x.base, DEFAULT_WEIGHTS) }));
  if (!seconds) { shipped = byRecords; whole = items; }
  for (const [method, s] of [['note sets (before)', noteSets(items)], ['records only', byRecords], ['records + training, held-out albums', await heldOut(items, PRIOR)]] as const)
    rows.push(`${name.padEnd(16)} ${method.padEnd(36)} top-1 ${pct(accuracy(s)).padStart(4)}   top-3 ${pct(accuracy(s, 3)).padStart(4)}   top-5 ${pct(accuracy(s, 5)).padStart(4)}`);
}
console.log(rows.join('\n'));

const wrong = shipped.filter((s) => s.order[0] !== s.track.answer);
console.log(`\nMisses (whole recording, records only): ${wrong.length} of ${shipped.length}`);
for (const s of wrong) console.log(`  ${RAGAS[s.track.answer].name} heard as ${RAGAS[s.order[0]].name}, true raga ranked ${s.order.indexOf(s.track.answer) + 1}  [${s.track.title}]`);

// When the card says "likely", how often is it right?
console.log('\nLabel on the card: right, wrong');
const labels = whole.map((x) => { const top = rankRagas(x.full, RECORD_MODEL)[0]; return { label: confidenceOf(top), right: top.raga === RAGAS[x.track.answer] }; });
for (const l of ['clear', 'likely', 'tentative', 'unclear']) { const b = labels.filter((x) => x.label === l); console.log(`  ${l.padEnd(10)} ${b.filter((x) => x.right).length}, ${b.filter((x) => !x.right).length}`); }
