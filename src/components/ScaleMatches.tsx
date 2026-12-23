import { useState } from 'react';
import type { ScaleMatch } from '../theory/scaleFit';
import type { Tradition } from '../theory/scales';
import { TRADITION_LABEL, melakarta } from '../theory/scales';
import { labelNote, type NotationContext } from '../theory/notation';
import { mod, pcName } from '../theory/pitch';

interface Props {
  perTradition: Record<Tradition, ScaleMatch[]>;
  selected: ScaleMatch | null;
  onSelect: (m: ScaleMatch) => void;
  preferFlats: boolean;
  tonicMidiRef: number;
}

const ORDER: Tradition[] = ['western', 'hindustani', 'carnatic', 'arabic', 'east-asian'];

/** Degree labels in the tradition's own vocabulary. */
function degreeLabels(m: ScaleMatch, preferFlats: boolean, tonicMidiRef: number): string[] {
  const t = m.scale.tradition;
  const systemFor: Record<Tradition, NotationContext['system']> = { western: 'western', hindustani: 'hindustani', carnatic: 'carnatic', arabic: 'arabic', 'east-asian': 'jianpu' };
  const ctx: NotationContext = {
    system: systemFor[t],
    tonicPc: m.tonicPc,
    tonicMidiRef,
    preferFlats,
    melakarta: m.scale.melakarta ? melakarta(m.scale.melakarta) : undefined,
  };
  return m.scale.degrees.map((d) => {
    const semis = Math.round(d / 100);
    const cents = d - semis * 100;
    const midi = tonicMidiRef + mod(Math.round((m.tonicPc * 100 + d) / 100) - m.tonicPc, 12) + (semis >= 12 ? 12 : 0);
    return labelNote(midi, cents, ctx).text;
  });
}

/** One best match per tradition; the runners-up open on request. Picking a match sets the labels the ladder and grid use. */
export function ScaleMatches({ perTradition, selected, onSelect, preferFlats, tonicMidiRef }: Props) {
  const [open, setOpen] = useState(false);
  const total = ORDER.reduce((n, t) => n + perTradition[t].length, 0);
  const best = ORDER.filter((t) => perTradition[t].length > 0).length;
  return (
    <section className="panel" aria-labelledby="scales-h">
      <h3 id="scales-h">The scale, named in every tradition</h3>
      <div className="matches">
        {ORDER.map((t) => {
          const list = open ? perTradition[t] : perTradition[t].slice(0, 1);
          if (list.length === 0) return (
            <div className="match" key={t} aria-disabled="true"><span className="trad">{TRADITION_LABEL[t]}</span><span className="name muted">No close match</span></div>
          );
          return list.map((m, i) => {
            const isSel = selected?.scale.id === m.scale.id && selected?.tonicPc === m.tonicPc;
            return (
              <button key={m.scale.id} type="button" className={`match${isSel ? ' selected' : ''}${i > 0 ? ' sub' : ''}`} onClick={() => onSelect(m)} aria-pressed={isSel}>
                {i === 0 && <span className="trad">{TRADITION_LABEL[t]}</span>}
                <span className="name">{m.scale.name} <span className="muted">on {pcName(m.tonicPc, preferFlats)}</span></span>
                <span className="cov">{Math.round(m.coverage * 100)}%</span>
                <span className="degrees">{degreeLabels(m, preferFlats, tonicMidiRef).join(' ')}{m.scale.aliases?.length ? ` · also ${m.scale.aliases.join(', ')}` : ''}</span>
              </button>
            );
          });
        })}
      </div>
      <div className="more">
        {total > best && <button type="button" className="btn small quiet" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Fewer matches' : `${total - best} more matches`}</button>}
        <p className="hint" style={{ marginTop: 8 }}>Percentages: how much of the recording's pitch energy falls on the scale's notes. Pick a match to use its labels.</p>
      </div>
    </section>
  );
}
