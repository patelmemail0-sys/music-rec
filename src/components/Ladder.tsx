import { useMemo } from 'react';
import type { KeyEstimate, Mode } from '../theory/key';
import { keyName, relativeKey } from '../theory/key';
import { labelNote, type NotationContext, type NotationSystem } from '../theory/notation';
import { mod } from '../theory/pitch';

interface Props {
  /** Context whose tonic already includes the transposition. */
  ctx: NotationContext;
  original: { tonicPc: number; mode: Mode };
  transpose: number;
  /** The selected scale's degrees in cents above the tonic, each in [0, 1200). */
  scaleCents: number[];
  scaleName?: string;
  keys: KeyEstimate[];
  current: KeyEstimate;
  onPickKey: (k: KeyEstimate) => void;
  onSystem: (s: NotationSystem) => void;
  /** MIDI note sounding under the playhead (before transposition), if any. */
  nowMidi?: number | null;
}

const LADDER_COLUMNS: Array<{ id: NotationSystem; label: string; fixed: boolean }> = [
  { id: 'western', label: 'Western', fixed: true },
  { id: 'solfege', label: 'Solfège', fixed: false },
  { id: 'hindustani', label: 'Sargam', fixed: false },
  { id: 'carnatic', label: 'Carnatic', fixed: false },
  { id: 'arabic', label: 'Maqam', fixed: true },
  { id: 'jianpu', label: 'Jianpu', fixed: false },
];

const STEP = 28;

/**
 * The modulator: one ladder of pitches from the keynote to its octave, every tradition's names side by side.
 * Fixed-pitch columns (Western letters, Arabic names) move when the music is transposed; relative columns stay.
 */
export function Ladder({ ctx, original, transpose, scaleCents, scaleName, keys, current, onPickKey, onSystem, nowMidi }: Props) {
  const rows = useMemo(() => {
    const scale = new Set<number>([0, 1200, ...scaleCents.map((c) => Math.round(c / 50) * 50)]);
    const cents = new Set<number>(scale);
    for (let c = 0; c <= 1200; c += 100) cents.add(c);
    const quarter = [...scale].filter((c) => c % 100 !== 0);
    return [...cents].sort((a, b) => b - a).map((c) => {
      const inScale = scale.has(c);
      const semis = Math.floor(c / 100), q = c - semis * 100;
      const midi = ctx.tonicMidiRef + semis;
      const labels = LADDER_COLUMNS.map(({ id }) => {
        const lab = labelNote(midi, q, { ...ctx, system: id });
        if (id === 'arabic') return lab.long ?? lab.text;
        if (q && id === 'western') return labelNote(midi, q, { ...ctx, system: 'arabic' }).text;
        return q ? `${lab.text}\u202f+¼` : lab.text;
      });
      // A quarter-tone degree sits between two semitone rungs: those two stay as bare lines.
      const crowded = !inScale && quarter.some((qc) => Math.abs(qc - c) === 50);
      return { cents: c, inScale, labels, tonic: c === 0 || c === 1200, crowded };
    });
  }, [scaleCents, ctx]);

  const rel = relativeKey({ tonicPc: ctx.tonicPc, mode: original.mode });
  const height = 13 * STEP;
  // ctx.tonicMidiRef already carries the transposition, as does the sounding note once shifted.
  const nowDelta = nowMidi == null ? null : nowMidi + transpose - ctx.tonicMidiRef;
  const nowCents = nowDelta == null ? null : nowDelta === 12 ? 1200 : mod(nowDelta, 12) * 100;

  return (
    <div className="ladder-block">
      <div className="ladder-head">
        <div className="key-name" key={ctx.tonicPc}>{keyName(ctx.tonicPc, original.mode)}</div>
        {transpose !== 0 ? (
          <div className="key-was">transposed {transpose > 0 ? '+' : ''}{transpose} from <s>{keyName(original.tonicPc, original.mode)}</s></div>
        ) : (
          <div className="key-meta">{Math.round(keys[0].confidence * 100)}% confidence · relative {keyName(rel.tonicPc, rel.mode)}{scaleName ? ` · ${scaleName}` : ''}</div>
        )}
        {keys.length > 1 && (
          <div className="alt-keys" aria-label="Alternative keys">
            <span>Also plausible</span>
            {keys.slice(0, 5).filter((k) => k !== current).slice(0, 3).map((k) => (
              <button key={k.name} type="button" className="alt" onClick={() => onPickKey(k)} title={`profile correlation ${k.correlation.toFixed(2)}`}>{k.name}</button>
            ))}
            {current !== keys[0] && <button type="button" className="alt is-reset" onClick={() => onPickKey(keys[0])}>back to {keys[0].name}</button>}
          </div>
        )}
      </div>

      <div className="ladder-cols" role="tablist" aria-label="Notation system">
        <span aria-hidden="true" />
        {LADDER_COLUMNS.map((c) => (
          <button key={c.id} type="button" role="tab" aria-selected={ctx.system === c.id} className={ctx.system === c.id ? 'on' : ''} onClick={() => onSystem(c.id)}>{c.label}</button>
        ))}
      </div>
      <div className="ladder" style={{ height }} role="img" aria-label={`Pitch ladder from ${keyName(ctx.tonicPc, original.mode)}: the scale's notes named in six systems`}>
        {rows.map((r) => (
          <div
            key={r.cents}
            className={`rung${r.inScale ? ' in' : ' out'}${r.tonic ? ' tonic' : ''}${r.crowded ? ' crowded' : ''}${r.cents === nowCents ? ' now' : ''}`}
            style={{ top: ((1200 - r.cents) / 100) * STEP }}
          >
            <span className="rung-line" aria-hidden="true" />
            {r.labels.map((l, i) => {
              const col = LADDER_COLUMNS[i];
              return (
                <span key={col.fixed ? `${col.id}-${transpose}` : col.id} className={`cell${col.id === ctx.system ? ' on' : ''}${col.fixed ? ' fixed' : ''}`}>{l}</span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The ladder before any recording: bare rungs and a line on what will fill them. */
export function EmptyLadder({ busy }: { busy: boolean }) {
  return (
    <div className="ladder-block is-empty" aria-hidden="true">
      <div className="ladder-head">
        <div className="key-name muted">{busy ? 'Reading…' : 'Key'}</div>
        <div className="key-meta">{busy ? 'The ladder fills in as soon as the recording is read.' : 'Once a recording is read, this ladder shows its key and the scale\u2019s names in every tradition.'}</div>
      </div>
      <div className="ladder-cols"><span /> {LADDER_COLUMNS.map((c) => <span key={c.id} className="col-label">{c.label}</span>)}</div>
      <div className="ladder" style={{ height: 13 * STEP }}>
        {Array.from({ length: 13 }, (_, i) => (
          <div key={i} className={`rung out${i === 0 || i === 12 ? ' tonic-empty' : ''}`} style={{ top: i * STEP }}><span className="rung-line" /></div>
        ))}
      </div>
    </div>
  );
}
