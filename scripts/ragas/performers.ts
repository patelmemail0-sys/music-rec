// Who is heard where, so that a song is always judged by a model that never heard its performers. Concerts, previews and
// Saraga spell the same name in different ways, and performers who recorded together have to stay together.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RagaModel } from '../../src/theory/ragaFit';
import { RAGA_MODEL, modelFrom } from '../../src/theory/ragas/model';
import { COMPMUSIC, loadConcerts } from './compmusic';
import { melodyMap } from '../../src/theory/ragaMelody';
import { leadOf, loadPreviews, type StoredPreview } from './previews';
import { loadManifest } from './saraga';

export const FOLDS = 5;
/** Accompanists, who play the beat or follow the singer: hearing them again gives nothing about a raga away. */
const ACCOMPANISTS = new Set(('zakirhussain,allarakha,swapanchaudhuri,anindochatterjee,shafaatahmedkhan,kishanmaharaj,kumarbose,ojasadhiya,mukundrajdeo,vijayghate,satyajittalwalkar,yogeshsamshi,sudhirpandey,'
  + 'ramkumarmishra,sanjoykumarmukherjee,mukeshjadhav,utpalmazumdar,udaimazumdar,subhajyotiguha,shahbazhussain,nainashah,manikmunde,satyanandparihast,govindpatwardhan,omkargulvady,vinayaknetke,abhijitbanerjee,'
  + 'appajalgaonkar,shivshankarray,fidahussainkhan,kamalachakravarti,kamalachakravarty,prodyotsen,anuradhapal,badalroy,bikramghosh,sandipbhattacharya,jnanghosh,traditional,variousartists,various').split(','));
const TITLES = /^(pandit|pt|ustad|ut|dr|vidushi|smt|shri|sri|begum|the|late|prof)$/;
const ONE: Record<string, string> = { kaushiki: 'kaushikichakrabarty', amirkahn: 'amirkhan', nabin: 'nabinshrestha', vbhat: 'vishwamohanbhatt', shivkumar: 'shivkumarsharma', gundechabrothers: 'gundecha', dagarbrothers: 'dagar' };
/** The names in a credit, without titles, spaces and accents. */
export function namesIn(credit: string): string[] {
  const names = credit.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s*(?:[,&/;+]|\band\b|\bwith\b|\bfeat\b)\s*/);
  return names.map((n) => n.split(/[^a-z]+/).filter((w) => !TITLES.test(w)).join('')).map((n) => ONE[n] ?? n).filter((n) => n.length > 2 && !ACCOMPANISTS.has(n));
}
/** Letters to change to turn one name into the other, up to 3. */
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + Number(a[i - 1] !== b[j - 1])); row = next; }
  return Math.min(3, row[b.length]);
}
const same = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 8 && (a.includes(b) || b.includes(a) || distance(a, b) <= (Math.min(a.length, b.length) >= 11 ? 2 : 1)));

export interface Dealt {
  /** The group these performers are in, for a song to test on; undefined when the app learned from none of them. */
  foldOf: (credit: string) => number | undefined;
  /** Every group with one of these performers in it. A song to learn from must stay out of the models that test any of them. */
  foldsOf: (credit: string) => number[];
  groups: string[][];
}
/**
 * Deals performers into FOLDS groups of about equal size. Those credited together on a song to test on share a group, so
 * that one model is new to all of them. `tested` are the credits of those songs, `learned` those of the rest.
 */
export function dealPerformers(tested: string[], learned: string[]): Dealt {
  const credits = tested.map(namesIn), all = [...credits, ...learned.map(namesIn)], names = [...new Set(all.flat())].sort(), parent = new Map(names.map((n) => [n, n]));
  const root = (n: string): string => { const p = parent.get(n)!; return p === n ? n : root(p); }, tie = (a: string, b: string) => parent.set(root(a), root(b));
  for (const c of credits) for (const n of c.slice(1)) tie(c[0], n);
  names.forEach((a, i) => { for (const b of names.slice(i + 1)) if (same(a, b)) tie(a, b); });
  const size = new Map<string, number>(), fold = new Map<string, number>(), load = new Array<number>(FOLDS).fill(0), heard = new Set(learned.flatMap(namesIn).map(root));
  for (const c of all) for (const r of new Set(c.map(root))) size.set(r, (size.get(r) ?? 0) + 1);
  for (const [r, n] of [...size].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) { const f = load.indexOf(Math.min(...load)); fold.set(r, f); load[f] += n; }
  const rootsOf = (credit: string) => namesIn(credit).flatMap((n) => (parent.has(n) ? [root(n)] : names.filter((x) => same(x, n)).map(root))).filter((r) => heard.has(r));
  return {
    foldOf: (credit) => { const [r] = rootsOf(credit); return r === undefined ? undefined : fold.get(r); },
    foldsOf: (credit) => [...new Set(rootsOf(credit).map((r) => fold.get(r)!))],
    groups: [...size.keys()].map((r) => names.filter((n) => root(n) === r)),
  };
}
/**
 * The groups for all the music here. Everything tested on is also learned from, by the models of the other groups, except
 * Saraga. `creditOf` adds the names a preview's recording is sold under elsewhere.
 */
export function everyone(): Dealt & { creditOf: (p: StoredPreview) => string } {
  const previews = loadPreviews(), sold = sameRecordings(previews), creditOf = (p: StoredPreview) => sold.get(p.file) ?? p.artist, concerts = loadConcerts().map((c) => c.artist);
  const saraga = loadManifest().map((t) => t.artists.join(', '));
  return { ...dealPerformers([...concerts, ...saraga, ...previews.filter((p) => p.test).map(creditOf)], [...concerts, ...previews.map(creditOf)]), creditOf };
}
/** For previews that are one recording sold under different names, all of those names: their melodies are all but identical. */
function sameRecordings(previews: StoredPreview[]): Map<string, string> {
  const maps = previews.map((p) => melodyMap(leadOf(p))), credits = new Map<string, Set<string>>();
  previews.forEach((p, i) => { for (let j = i + 1; j < previews.length; j++) {
    const q = previews[j], a = maps[i], b = maps[j]; if (q.raga !== p.raga || q.artist === p.artist || !a || !b) continue;
    let alike = 0; for (let k = 0; k < a.length; k++) alike += a[k] * b[k];
    if (alike < 0.985) continue;
    const both = new Set([p.artist, q.artist, ...(credits.get(p.file) ?? []), ...(credits.get(q.file) ?? [])]); credits.set(p.file, both); credits.set(q.file, both);
  } });
  return new Map([...credits].map(([file, names]) => [file, [...names].join(', ')]));
}
/** The model to judge a credit with: the one that never heard those performers, or the app's own when nobody did. */
export function modelsByPerformer(): { modelFor: (credit: string) => RagaModel; creditOf: (p: StoredPreview) => string } {
  const { foldOf, creditOf } = everyone(), folds = Array.from({ length: FOLDS }, (_, i) => modelFrom(JSON.parse(readFileSync(join(COMPMUSIC, `fold-${i}.json`), 'utf8'))));
  return { modelFor: (credit) => { const f = foldOf(credit); return f === undefined ? RAGA_MODEL : folds[f]; }, creditOf };
}
