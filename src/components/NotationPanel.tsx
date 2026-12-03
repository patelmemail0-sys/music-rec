import { Suspense, lazy, useMemo, useState } from 'react';
import type { AnalysisResult } from '../audio/types';
import type { NotationContext, NotationSystem } from '../theory/notation';
import { NOTATION_SYSTEMS } from '../theory/notation';
import type { Mode } from '../theory/key';
import type { Layer } from '../types';
import { buildMeasures, trimEmptyMeasures } from '../notation/quantize';
const StaffView = lazy(() => import('./StaffView').then((m) => ({ default: m.StaffView })));
import { TextNotation } from './TextNotation';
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

export function NotationPanel({ result, system, onSystem, layer, onLayer, ctx, keyEst, transpose, chordsLikely }: Props) {
  const [view, setView] = useState<'staff' | 'text'>('staff');
  const [limit, setLimit] = useState(16);
  const [showChords, setShowChords] = useState(chordsLikely);

  const notes = layer === 'bass' ? result.bass : result.melody;
  const measuresAll = useMemo(() => trimEmptyMeasures(buildMeasures(layer === 'chords' ? [] : notes, result.chords, result.tempo, result.duration)), [notes, result, layer]);
  const measures = measuresAll.slice(0, limit);
  const info = NOTATION_SYSTEMS.find((s) => s.id === system)!;
  const staffAvailable = system === 'western';
  const effectiveView = staffAvailable ? view : 'text';

  return (
    <section className="card">
      <div className="card-head">
        <h2>5 · Notation{transpose !== 0 ? ` (transposed ${transpose > 0 ? '+' : ''}${transpose})` : ''}</h2>
        <span className="muted">{info.description}</span>
      </div>
      <div className="notation-controls">
        <label className="field">Notation system
          <select value={system} onChange={(e) => onSystem(e.target.value as NotationSystem)}>
            {NOTATION_SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <label className="field">Layer
          <div className="seg">
            <button className={layer === 'melody' ? 'active' : ''} onClick={() => onLayer('melody')}>Melody / vocal</button>
            <button className={layer === 'bass' ? 'active' : ''} onClick={() => onLayer('bass')}>Bass</button>
            <button className={layer === 'chords' ? 'active' : ''} onClick={() => onLayer('chords')}>Chords only</button>
          </div>
        </label>
        {staffAvailable && (
          <label className="field">View
            <div className="seg">
              <button className={view === 'staff' ? 'active' : ''} onClick={() => setView('staff')}>Staff</button>
              <button className={view === 'text' ? 'active' : ''} onClick={() => setView('text')}>Letter grid</button>
            </div>
          </label>
        )}
        <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8 }}>
          <input type="checkbox" checked={showChords} onChange={(e) => setShowChords(e.target.checked)} /> chord symbols
        </label>
        <span className="chip accent">{info.relative ? `Sa / Do = ${pcName(ctx.tonicPc, ctx.preferFlats)}` : `Key: ${pcName(keyEst.tonicPc, keyEst.preferFlats)} ${keyEst.mode}`}</span>
        <span className="chip">{Math.round(result.tempo.bpm)} BPM · 4/4 grid · 16th-note quantization</span>
      </div>

      {measures.length === 0 ? (
        <div className="notice">No pitched notes were found for this layer.</div>
      ) : effectiveView === 'staff' ? (
        <Suspense fallback={<div className="notice">Loading staff renderer…</div>}>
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

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 12 }}>
        <span className="muted">Showing {measures.length} of {measuresAll.length} bars</span>
        {limit < measuresAll.length && <button className="btn small" onClick={() => setLimit((l) => l + 16)}>Show 16 more</button>}
        {limit > 16 && <button className="btn small" onClick={() => setLimit(16)}>Collapse</button>}
      </div>
      <div className="hint" style={{ marginTop: 8 }}>
        Melody = predominant pitch (usually the lead vocal or lead instrument). Chords and bass come from the harmony. Transcription from a full mix is approximate: use it as a starting point, not a final score.
      </div>
    </section>
  );
}
