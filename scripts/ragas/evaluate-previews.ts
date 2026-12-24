// What someone searching the app gets: iTunes previews whose title names their raga (previews.ts), judged as the app does it.
//   bun scripts/ragas/evaluate-previews.ts
// Each is judged by a model that never heard its performers. A title can be wrong, so even a perfect answer would miss a few.
// Half the performers were used to choose settings; only the other half is a fair test.
import { ragaById } from '../../src/theory/ragas';
import { confidenceOf } from '../../src/theory/ragaFit';
import { readRaga } from '../../src/theory/readRaga';
import { loadConcerts } from './compmusic';
import { modelsByPerformer } from './performers';
import { leadOf, loadPreviews } from './previews';

const { modelFor, creditOf } = modelsByPerformer(), concerts = new Set(loadConcerts().map((c) => c.raga));
const half = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 2; };
const rows = loadPreviews().filter((p) => p.test).map((p) => {
  const fit = readRaga({ leadCurve: leadOf(p), tanpura: p.tanpura, keys: p.keys }, modelFor(creditOf(p))), [top] = fit.matches;
  return { p, top, rank: fit.matches.findIndex((m) => m.raga.id === p.raga), recorded: concerts.has(p.raga), tuned: half(p.artist) === 0, label: top ? confidenceOf(top) : 'unclear' };
});
const pct = (n: number, all: number) => `${n} of ${all} (${Math.round((100 * n) / Math.max(1, all))}%)`;
for (const [name, set] of [['performers never used to choose settings', rows.filter((r) => !r.tuned)], ['performers used to choose settings', rows.filter((r) => r.tuned)], ['all', rows]] as const) {
  console.log(`\n${name}: ${set.length} previews of ${new Set(set.map((r) => r.p.raga)).size} ragas`);
  for (const [kind, q] of [['all ragas', set], ['learned from concerts', set.filter((r) => r.recorded)], ['from previews only', set.filter((r) => !r.recorded)]] as const)
    console.log(`  ${kind.padEnd(22)} right ${pct(q.filter((r) => r.rank === 0).length, q.length)}, in the top three ${pct(q.filter((r) => r.rank >= 0 && r.rank < 3).length, q.length)}`);
  console.log(`  label, right and wrong: ${['clear', 'likely', 'tentative', 'unclear'].map((l) => `${l} ${set.filter((r) => r.label === l && r.rank === 0).length} and ${set.filter((r) => r.label === l && r.rank !== 0).length}`).join(', ')}`);
}
console.log('\nmisses, with the share shown');
for (const r of rows.filter((x) => x.rank !== 0)) console.log(`  ${ragaById(r.p.raga)!.name} as ${r.top?.raga.name ?? 'nothing'} ${Math.round(100 * (r.top?.share ?? 0))}% ${r.label}, true raga ranked ${r.rank + 1}  [${r.p.title}, ${r.p.artist}]`);
