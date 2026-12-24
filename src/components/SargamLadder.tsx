import type { PhraseNote, Raga, Swara } from '../theory/ragas/schema';
import { arohaSwaras, avarohaSwaras, parsePhrase, ragaSwaras, swaraPc } from '../theory/ragas/schema';
import { HINDUSTANI_LONG } from '../theory/notation';

const ROW = 24, LABEL = 30, PAD = 14;
/** Wide enough to read on a phone without scrolling; long lines are drawn closer together to fit. */
const WIDTH = 360, STEP_MAX = 30, STEP_MIN = 13;

/**
 * The raga's notes as rungs, with a melody line drawn across them: the ascent and descent by default, or a phrase that
 * was heard. A line shows at a glance what a list of letters hides, such as a note skipped going up or a zigzag.
 */
export function SargamLadder({ raga, phrase }: { raga: Raga; phrase: string | null }) {
  const up = parsePhrase(raga.aroha), down = parsePhrase(raga.avaroha), picked = phrase ? parsePhrase(phrase) : null;
  const lines: Array<{ notes: PhraseNote[]; cls: string; label: string }> = picked
    ? [{ notes: picked, cls: 'picked', label: 'phrase' }]
    : [{ notes: up, cls: 'up', label: 'going up' }, { notes: down, cls: 'down', label: 'coming down' }];
  // Rungs cover the middle octave always, and reach further only when a line does.
  const semis = lines.flatMap((l) => l.notes.map((n) => n.semi));
  const swaras = ragaSwaras(raga);
  const rungs: Array<{ semi: number; swara: Swara }> = [];
  for (let o = -2; o <= 2; o++) for (const s of swaras) {
    const semi = swaraPc(s) + 12 * o;
    if (semi >= Math.min(0, ...semis) && semi <= Math.max(12, ...semis)) rungs.push({ semi, swara: s });
  }
  // A phrase may touch a note outside the ascent and descent; it still needs a rung.
  for (const n of lines.flatMap((l) => l.notes)) if (!rungs.some((r) => r.semi === n.semi)) rungs.push({ semi: n.semi, swara: n.swara });
  rungs.sort((a, b) => b.semi - a.semi);
  const y = (semi: number) => PAD + rungs.findIndex((r) => r.semi === semi) * ROW;
  const count = lines.reduce((a, l) => a + l.notes.length, 0) + (lines.length - 1);
  const step = Math.max(STEP_MIN, Math.min(STEP_MAX, (WIDTH - LABEL - PAD) / count));
  const width = Math.max(WIDTH, LABEL + PAD + count * step), height = PAD * 2 + (rungs.length - 1) * ROW;
  const onlyDown = new Set(avarohaSwaras(raga).filter((s) => !arohaSwaras(raga).includes(s)));

  let x = LABEL + PAD;
  const drawn = lines.map((l) => {
    const pts = l.notes.map((n) => ({ n, x: (x += step) - step, y: y(n.semi) }));
    x += step;
    return { ...l, pts };
  });
  const role = (s: Swara) => (s === raga.vadi ? 'vadi' : s === raga.samvadi ? 'samvadi' : '');
  const spoken = drawn.map((l) => `${l.label}: ${l.notes.map((n) => HINDUSTANI_LONG[swaraPc(n.swara)]).join(', ')}`).join('. ');

  return (
    <div className="ladder">
      <svg viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width * 1.35, minWidth: width * 0.7 }} role="img" aria-label={`${raga.name}, ${spoken}`}>
        {rungs.map((r) => (
          <g key={r.semi} className={`rung ${role(r.swara)}`}>
            <text x={LABEL - 10} y={y(r.semi)} dominantBaseline="central" textAnchor="end">{r.swara}</text>
            {r.semi >= 12 && <circle cx={LABEL - 14} cy={y(r.semi) - 10} r="1.3" />}
            {r.semi < 0 && <circle cx={LABEL - 14} cy={y(r.semi) + 10} r="1.3" />}
            <line x1={LABEL} x2={width - 4} y1={y(r.semi)} y2={y(r.semi)} strokeDasharray={onlyDown.has(r.swara) ? '2 5' : undefined} />
          </g>
        ))}
        {drawn.map((l) => (
          <g key={l.label} className={`contour ${l.cls}`}>
            {l.pts.slice(1).map((p, i) => (l.pts[i].n.breath ? null : <line key={i} x1={l.pts[i].x} y1={l.pts[i].y} x2={p.x} y2={p.y} />))}
            {l.pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.n.hold ? 5.5 : 3.5} />)}
          </g>
        ))}
      </svg>
    </div>
  );
}
