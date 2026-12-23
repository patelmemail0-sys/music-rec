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

export function ScaleMatches({ perTradition, selected, onSelect, preferFlats, tonicMidiRef }: Props) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>The scale, named in every tradition</h2>
        <span className="sub">Same pitches, different vocabularies. Pick one to use its labels, for example a melakarta's swarasthanas.</span>
      </div>
      <div className="traditions">
        {ORDER.map((t) => (
          <div className="tradition" key={t}>
            <h3>{TRADITION_LABEL[t]}</h3>
            {perTradition[t].length === 0 && <div className="hint">No close match</div>}
            {perTradition[t].map((m, i) => {
              const isSel = selected?.scale.id === m.scale.id && selected?.tonicPc === m.tonicPc;
              return (
                <button key={m.scale.id} className={`match ${isSel ? 'selected' : ''}`} onClick={() => onSelect(m)} aria-pressed={isSel}>
                  <span className="name">{m.scale.name} <span className="muted">on {pcName(m.tonicPc, preferFlats)}</span>{i === 0 && <span className="chip quiet">closest</span>}</span>
                  <span className="degrees">{degreeLabels(m, preferFlats, tonicMidiRef).join(' ')}</span>
                  <span className="cov">{Math.round(m.coverage * 100)}% of pitch energy on scale tones{m.scale.aliases?.length ? ` · also: ${m.scale.aliases.join(', ')}` : ''}{m.scale.note ? ` · ${m.scale.note}` : ''}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
