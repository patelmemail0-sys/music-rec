import type { Measure } from '../notation/quantize';
import { labelNote, labelPitchClass, type NotationContext } from '../theory/notation';
import { chordSuffix, NO_CHORD_ROOT } from '../theory/chords';
import { mod } from '../theory/pitch';

interface Props {
  measures: Measure[];
  transpose: number;
  ctx: NotationContext;
  showChords: boolean;
  /** Playhead position; the cell under it is lit. */
  currentTime?: number;
}

/**
 * Bhatkhande-style grid: 16 cells per bar (4 beats × 4), note labels at onsets,
 * "–" sustains, "·" rests, chord labels above.
 */
export function TextNotation({ measures, transpose, ctx, showChords, currentTime }: Props) {
  return (
    <div className="text-notation">
      <div className="legend">
        <span>– sustain</span><span>· rest</span>
        {ctx.system !== 'western' && ctx.system !== 'arabic' && <span>dot above = upper octave, dot below = lower octave</span>}
        {ctx.system === 'arabic' && <span>𝄳 half-flat (−¼ tone) · 𝄲 half-sharp (+¼ tone)</span>}
        <span>| beat boundaries</span>
      </div>
      {measures.map((m) => {
        const cells: Array<{ text: string; cls: string; sub?: string }> = Array.from({ length: 16 }, () => ({ text: '·', cls: 'rest' }));
        for (const gn of m.notes) {
          for (let t = gn.tick; t < gn.tick + gn.ticks && t < 16; t++) {
            if (gn.midi === null) { cells[t] = { text: '·', cls: 'rest' }; continue; }
            if (t === gn.tick && !gn.tiePrev) {
              const lab = labelNote(gn.midi + transpose, gn.cents, ctx);
              const cls = lab.relOctave > 0 ? 'upper' : lab.relOctave < 0 ? 'lower' : '';
              const sub = ctx.system === 'arabic' && lab.quarterToneCents ? `${lab.quarterToneCents > 0 ? '+' : ''}${lab.quarterToneCents}¢` : undefined;
              cells[t] = { text: lab.text, cls, sub };
            } else cells[t] = { text: '–', cls: 'sustain' };
          }
        }
        const t0 = currentTime ?? -1;
        const nowTick = t0 >= m.startTime && t0 < m.endTime ? Math.min(15, Math.max(0, Math.floor(((t0 - m.startTime) / (m.endTime - m.startTime)) * 16))) : -1;
        const chordCells = new Map<number, string>();
        if (showChords) for (const c of m.chords) {
          if (c.seg.rootPc === NO_CHORD_ROOT) continue;
          const root = labelPitchClass(mod(c.seg.rootPc + transpose, 12), ctx);
          chordCells.set(Math.min(15, c.tick), `${root}${chordSuffix(c.seg.quality)}`);
        }
        return (
          <div className="measure-row" key={m.index}>
            <div className="num">{m.index + 1}</div>
            <div className="measure-grid">
              {Array.from({ length: 16 }, (_, t) => (
                <div className="chord-cell" key={`c${t}`} style={{ gridColumn: t + 1 }}>{chordCells.get(t) ?? ''}</div>
              ))}
              {cells.map((c, t) => (
                <div className={`cell ${c.cls} ${t % 4 === 0 ? 'beat' : ''} ${t === 0 ? 'first' : ''}${t === nowTick ? ' now' : ''}`} key={t} style={{ gridColumn: t + 1 }}>
                  {c.text}{c.sub && <small>{c.sub}</small>}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
