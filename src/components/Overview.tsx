import type { KeyEstimate, Mode } from '../theory/key';
import { relativeKey, keyName } from '../theory/key';
import type { TempoResult } from '../audio/tempo';
import type { TraditionFeatures, TraditionScores } from '../audio/features';
import { formatCents, pcName } from '../theory/pitch';

interface KeyCardProps {
  keys: KeyEstimate[];
  /** What the app chose by itself. */
  auto: KeyEstimate;
  /** How sure the app is of Sa, when it was read from the tanpura and the melody and not by the key finder. */
  saBelief: number | null;
  tonicPc: number;
  mode: Mode;
  onPick: (k: KeyEstimate) => void;
}

export function KeyCard({ keys, auto, saBelief, tonicPc, mode, onPick }: KeyCardProps) {
  const current = keys.find((k) => k.tonicPc === tonicPc && k.mode === mode) ?? auto;
  const rel = relativeKey(current);
  const isDetected = current === auto, confidence = saBelief ?? keys[0].confidence;
  const offered = keys.slice(0, 6).includes(auto) ? keys.slice(0, 6) : [auto, ...keys.slice(0, 5)];
  return (
    <div className="card">
      <div className="card-head"><h3>Key</h3>{!isDetected && <span className="chip warm">set by you</span>}</div>
      <div className="key-display" aria-live="polite"><span className="swap" key={current.name}>{current.name}</span></div>
      <div className="conf">
        <span>confidence</span>
        <div className="conf-bar"><div className="conf-fill" style={{ transform: `scaleX(${Math.max(0.02, confidence)})` }} /></div>
        <span className="mono">{Math.round(confidence * 100)}%</span>
      </div>
      <div className="hint" style={{ marginTop: 8 }}>{saBelief === null ? <>Relative: {keyName(rel.tonicPc, rel.mode)} · profile correlation {current.correlation.toFixed(2)}</> : `Sa = ${pcName(auto.tonicPc, auto.preferFlats)}, read from the drone and the melody`}</div>
      <div className="alt-keys" role="group" aria-label="Alternative keys">
        {offered.map((k) => (
          <button key={k.name} className={`btn sm ${k.tonicPc === tonicPc && k.mode === mode ? 'active' : ''}`} onClick={() => onPick(k)} title={`correlation ${k.correlation.toFixed(2)}`} aria-pressed={k.tonicPc === tonicPc && k.mode === mode}>
            {k.name}
          </button>
        ))}
      </div>
      <div className="hint" style={{ marginTop: 10 }}>Pick another key to change the tonic (Sa / Do) used by every notation.</div>
    </div>
  );
}

export function TempoCard({ tempo, tuningOffsetCents, a4Hz, duration, rmsDb }: { tempo: TempoResult; tuningOffsetCents: number; a4Hz: number; duration: number; rmsDb: number }) {
  const mm = Math.floor(duration / 60), ss = Math.round(duration % 60).toString().padStart(2, '0');
  return (
    <div className="card">
      <div className="card-head"><h3>Tempo and tuning</h3></div>
      <div className="stats">
        <div className="stat"><span className="v">{Math.round(tempo.bpm)}<small>BPM</small></span><span className="l">tempo · confidence {Math.round(tempo.confidence * 100)}%</span></div>
        <div className="stat"><span className="v">{a4Hz.toFixed(1)}<small>Hz</small></span><span className="l">A4 · {formatCents(tuningOffsetCents)} from 440</span></div>
        <div className="stat"><span className="v">{mm}:{ss}</span><span className="l">analyzed length</span></div>
        <div className="stat"><span className="v">{rmsDb.toFixed(0)}<small>dB</small></span><span className="l">RMS level</span></div>
      </div>
    </div>
  );
}

export function FrameworkCard({ scores, features, asRaga, onAsRaga }: { scores: TraditionScores; features: TraditionFeatures; asRaga: boolean | null; onAsRaga: (raga: boolean | null) => void }) {
  const rows: Array<[string, number, string]> = [
    ['Western / harmonic', scores.western, features.accompaniment < 0.15 ? 'a tune by itself, with no clear drone' : 'chords, bass and other parts around the tune'],
    ['Indian classical', scores.indian, 'one melody over a steady drone'],
  ];
  const top = rows.reduce((a, b) => (b[1] > a[1] ? b : a));
  const other = scores.indian <= scores.western;
  return (
    <div className="card">
      <div className="card-head"><h3>Musical framework</h3><span className="chip quiet">heuristic</span></div>
      <div style={{ marginBottom: 12 }}>Sounds most like <strong>{top[0]}</strong> <span className="muted">· {top[2]}</span></div>
      <div className="bars">
        {rows.map(([name, v]) => (
          <div className={`bar-row ${name === top[0] ? 'accent' : ''}`} key={name}>
            <span>{name}</span>
            <div className="track"><div className="fill" style={{ transform: `scaleX(${Math.max(0.01, v)})` }} /></div>
            <span className="mono">{Math.round(v * 100)}%</span>
          </div>
        ))}
      </div>
      <div className="hint" style={{ marginTop: 12 }}>
        sound beside the melody: {Math.round(features.accompaniment * 100)}% other parts · {Math.round(features.drone * 100)}% steady drone
      </div>
      <button className={`btn sm ${asRaga === other ? 'active' : ''}`} style={{ marginTop: 12 }} aria-pressed={asRaga === other} onClick={() => onAsRaga(asRaga === other ? null : other)}>
        {other ? 'This is a raga performance' : 'This is not a raga performance'}
      </button>
    </div>
  );
}

export function ProgressBar({ progress, stage }: { progress?: number; stage: string }) {
  const indeterminate = progress === undefined;
  return (
    <div className={`panel progress ${indeterminate ? 'indeterminate' : ''}`} aria-live="polite" role="status">
      <div className="progress-row"><span>{stage}</span>{!indeterminate && <span className="mono">{Math.round(progress * 100)}%</span>}</div>
      <div className="progress-bar"><div className="progress-fill" style={indeterminate ? undefined : { transform: `scaleX(${Math.max(0.01, progress)})` }} /></div>
    </div>
  );
}
