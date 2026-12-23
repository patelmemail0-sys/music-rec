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
  /** Playhead position, so the letter grid can light the cell under it. */
  currentTime: number;
}

/** The notation tab: the tune written out in the chosen system, staff or letter grid. */
export function NotationPanel({ result, system, onSystem, layer, onLayer, ctx, keyEst, transpose, chordsLikely, currentTime }: Props) {
  const [view, setView] = useState<'staff' | 'text'>('staff');
  const [tools, setTools] = useState(false);
  const [limit, setLimit] = useState(16);
  const [showChords, setShowChords] = useState(chordsLikely);

  const notes = layer === 'bass' ? result.bass : result.melody;
  const measuresAll = useMemo(() => trimEmptyMeasures(buildMeasures(layer === 'chords' ? [] : notes, result.chords, result.tempo, result.duration)), [notes, result, layer]);
  const measures = measuresAll.slice(0, limit);
  const info = NOTATION_SYSTEMS.find((s) => s.id === system)!;
  const staffAvailable = system === 'western';
  const effectiveView = staffAvailable ? view : 'text';

  const layerLabel = layer === 'melody' ? 'melody' : layer === 'bass' ? 'bass' : 'chords only';
  const viewLabel = effectiveView === 'staff' ? 'staff' : 'letter grid';

  return (
    <>
      <button type="button" className="tools-toggle" aria-expanded={tools} onClick={() => setTools(!tools)}>
        <span>Reading options</span><span className="muted">{info.label.replace(/\s*\(.*\)$/, '')} · {layerLabel}{staffAvailable ? ` · ${viewLabel}` : ''}</span>
      </button>
      <div className={`toolbar${tools ? ' open' : ''}`}>
        <label className="field">Notation system
          <select value={system} onChange={(e) => onSystem(e.target.value as NotationSystem)}>
            {NOTATION_SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <label className="field">Layer
          <div className="seg" role="group" aria-label="Layer">
            <button type="button" className={layer === 'melody' ? 'active' : ''} onClick={() => onLayer('melody')}>Melody</button>
            <button type="button" className={layer === 'bass' ? 'active' : ''} onClick={() => onLayer('bass')}>Bass</button>
            <button type="button" className={layer === 'chords' ? 'active' : ''} onClick={() => onLayer('chords')}>Chords only</button>
          </div>
        </label>
        {staffAvailable && (
          <label className="field">View
            <div className="seg" role="group" aria-label="View">
              <button type="button" className={view === 'staff' ? 'active' : ''} onClick={() => setView('staff')}>Staff</button>
              <button type="button" className={view === 'text' ? 'active' : ''} onClick={() => setView('text')}>Letter grid</button>
            </div>
          </label>
        )}
        <label className="checks" style={{ paddingBottom: 8 }}>
          <label><input type="checkbox" checked={showChords} onChange={(e) => setShowChords(e.target.checked)} /> chord symbols</label>
        </label>
        <span className={`chip ${transpose ? 'blue' : 'red'}`} style={{ marginBottom: 5 }}>{info.relative ? `Sa / Do = ${pcName(ctx.tonicPc, ctx.preferFlats)}` : `${pcName(keyEst.tonicPc, keyEst.preferFlats)} ${keyEst.mode}`}{transpose ? ` · ${transpose > 0 ? '+' : ''}${transpose}` : ''}</span>
      </div>
      <p className="note">{info.description}</p>

      {measures.length === 0 ? (
        <div className="blank">No pitched notes were found for this layer. Try the melody layer, or a recording with a clearer lead line.</div>
      ) : effectiveView === 'staff' ? (
        <Suspense fallback={<div className="notice">Drawing the staff…</div>}>
          <StaffView
            measures={measures}
            transpose={transpose}
            keyTonicPc={keyEst.tonicPc}
            mode={keyEst.mode}
            preferFlats={keyEst.preferFlats}
            clef={layer === 'bass' ? 'bass' : 'treble'}
            showChords={showChords}
            currentTime={currentTime}
          />
        </Suspense>
      ) : (
        <TextNotation currentTime={currentTime} measures={measures} transpose={transpose} ctx={ctx} showChords={showChords} />
      )}

      <div className="row">
        <span className="muted">{measures.length} of {measuresAll.length} bars · {Math.round(result.tempo.bpm)} BPM · 4/4 · 16th-note grid</span>
        {limit < measuresAll.length && <button type="button" className="btn small" onClick={() => setLimit((l) => l + 16)}>Show 16 more</button>}
        {limit > 16 && <button type="button" className="btn small quiet" onClick={() => setLimit(16)}>Fewer</button>}
      </div>
      <p className="note">
        The melody is the predominant pitch, usually the lead voice or instrument; chords and bass come from the harmony. A full mix is transcribed approximately: a starting point, not a final score.
      </p>
    </>
  );
}
