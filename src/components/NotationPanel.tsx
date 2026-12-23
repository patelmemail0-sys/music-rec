import { Suspense, lazy, useMemo, useState } from 'react';
import type { AnalysisResult } from '../audio/types';
import type { NotationContext, NotationSystem } from '../theory/notation';
import { NOTATION_SYSTEMS } from '../theory/notation';
import type { Mode } from '../theory/key';
import type { Layer } from '../types';
import { buildMeasures, trimEmptyMeasures } from '../notation/quantize';
const StaffView = lazy(() => import('./StaffView').then((m) => ({ default: m.StaffView })));
import { TextNotation } from './TextNotation';
import { Segmented, type SegOption } from './Segmented';
import { Icon } from './Icon';
import { pcName } from '../theory/pitch';

interface Props {
  result: AnalysisResult;
  system: NotationSystem;
  onSystem: (s: NotationSystem) => void;
  layer: Layer;
  onLayer: (l: Layer) => void;
  /** Context whose tonic already includes the transposition. */
  ctx: NotationContext;
  keyEst: { tonicPc: number; mode: Mode; preferFlats: boolean };
  transpose: number;
  /** Whether the audio looks harmonic (chord symbols shown by default). */
  chordsLikely: boolean;
}

type View = 'staff' | 'text';
const LAYERS: SegOption<Layer>[] = [
  { value: 'melody', label: 'Melody / vocal' },
  { value: 'bass', label: 'Bass' },
  { value: 'chords', label: 'Chords only' },
];
const VIEWS: SegOption<View>[] = [
  { value: 'staff', label: 'Staff' },
  { value: 'text', label: 'Letter grid' },
];

export function NotationPanel({ result, system, onSystem, layer, onLayer, ctx, keyEst, transpose, chordsLikely }: Props) {
  const [view, setView] = useState<View>('staff');
  const [limit, setLimit] = useState(16);
  const [showChords, setShowChords] = useState(chordsLikely);

  const notes = layer === 'bass' ? result.bass : result.melody;
  const measuresAll = useMemo(() => trimEmptyMeasures(buildMeasures(layer === 'chords' ? [] : notes, result.chords, result.tempo, result.duration)), [notes, result, layer]);
  const measures = measuresAll.slice(0, limit);
  const info = NOTATION_SYSTEMS.find((s) => s.id === system)!;
  const staffAvailable = system === 'western';
  const effectiveView: View = staffAvailable ? view : 'text';

  return (
    <section className="panel">
      <div className="panel-head">
        <div className="row">
          <h2>Notation</h2>
          {transpose !== 0 && <span className="chip warm">transposed {transpose > 0 ? '+' : ''}{transpose}</span>}
        </div>
        <span className="sub">{info.description}</span>
      </div>
      <div className="controls">
        <label className="field">Notation system
          <select value={system} onChange={(e) => onSystem(e.target.value as NotationSystem)}>
            {NOTATION_SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <div className="field">Layer
          <Segmented options={LAYERS} value={layer} onChange={onLayer} ariaLabel="Layer" />
        </div>
        {staffAvailable && (
          <div className="field">View
            <Segmented options={VIEWS} value={view} onChange={setView} ariaLabel="View" />
          </div>
        )}
        <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 9, color: 'var(--text-2)' }}>
          <input type="checkbox" checked={showChords} onChange={(e) => setShowChords(e.target.checked)} /> chord symbols
        </label>
        <div className="chips">
          <span className="chip accent">{info.relative ? `Sa / Do = ${pcName(ctx.tonicPc, ctx.preferFlats)}` : `Key: ${pcName(keyEst.tonicPc, keyEst.preferFlats)} ${keyEst.mode}`}</span>
          <span className="chip">{Math.round(result.tempo.bpm)} BPM · 4/4 · 16th-note grid</span>
        </div>
      </div>

      {measures.length === 0 ? (
        <div className="notice">No pitched notes were found for this layer.</div>
      ) : effectiveView === 'staff' ? (
        <Suspense fallback={<div className="wave-skeleton" aria-label="Loading staff renderer" role="status" />}>
          <StaffView
            measures={measures}
            transpose={transpose}
            keyTonicPc={keyEst.tonicPc}
            mode={keyEst.mode}
            preferFlats={keyEst.preferFlats}
            clef={layer === 'bass' ? 'bass' : 'treble'}
            showChords={showChords}
          />
        </Suspense>
      ) : (
        <TextNotation measures={measures} transpose={transpose} ctx={ctx} showChords={showChords} />
      )}

      <div className="row" style={{ marginTop: 14 }}>
        <span className="muted">Showing {measures.length} of {measuresAll.length} bars</span>
        {limit < measuresAll.length && <button className="btn sm" onClick={() => setLimit((l) => l + 16)}><Icon name="plus" size={13} />16 more</button>}
        {limit > 16 && <button className="btn ghost sm" onClick={() => setLimit(16)}>Collapse</button>}
      </div>
      <div className="hint" style={{ marginTop: 10 }}>
        Melody is the predominant pitch, usually the lead vocal or lead instrument. Chords and bass come from the harmony. Transcription from a full mix is approximate: a starting point, not a final score.
      </div>
    </section>
  );
}
