import type { KeyEstimate, Mode } from '../theory/key';
import { relativeKey, keyName } from '../theory/key';
import type { TempoResult } from '../audio/tempo';
import type { TraditionFeatures, TraditionScores } from '../audio/features';
import { formatCents } from '../theory/pitch';

export function KeyCard({ keys, tonicPc, mode, onPick }: { keys: KeyEstimate[]; tonicPc: number; mode: Mode; onPick: (k: KeyEstimate) => void }) {
  const current = keys.find((k) => k.tonicPc === tonicPc && k.mode === mode) ?? keys[0];
  const rel = relativeKey(current);
  const isDetected = current === keys[0];
  return (
    <div className="card">
      <div className="card-head"><h3>Key</h3>{!isDetected && <span className="chip amber">manually set</span>}</div>
      <div className="key-big">{current.name}</div>
      <div className="conf">
        <span>confidence</span>
        <div className="bar"><div style={{ width: `${Math.round(keys[0].confidence * 100)}%` }} /></div>
        <span>{Math.round(keys[0].confidence * 100)}%</span>
      </div>
      <div className="muted" style={{ marginTop: 6, fontSize: '.9rem' }}>Relative: {keyName(rel.tonicPc, rel.mode)} · K-K profile correlation {current.correlation.toFixed(2)}</div>
      <div className="alt-keys">
        {keys.slice(0, 6).map((k) => (
          <button key={k.name} className={`btn small ${k.tonicPc === tonicPc && k.mode === mode ? 'active' : ''}`} onClick={() => onPick(k)} title={`correlation ${k.correlation.toFixed(2)}`}>
            {k.name}
          </button>
        ))}
      </div>
      <div className="hint" style={{ marginTop: 8 }}>Pick an alternative to change the tonic (Sa / Do) used by every notation below.</div>
    </div>
  );
}

export function TempoCard({ tempo, tuningOffsetCents, a4Hz, duration, rmsDb }: { tempo: TempoResult; tuningOffsetCents: number; a4Hz: number; duration: number; rmsDb: number }) {
  const mm = Math.floor(duration / 60), ss = Math.round(duration % 60).toString().padStart(2, '0');
  return (
    <div className="card">
      <div className="card-head"><h3>Tempo & tuning</h3></div>
      <div className="stats">
        <div className="stat"><span className="v">{Math.round(tempo.bpm)} <small style={{ fontSize: '.9rem', color: 'var(--muted)' }}>BPM</small></span><span className="l">tempo · confidence {Math.round(tempo.confidence * 100)}%</span></div>
        <div className="stat"><span className="v">A4 = {a4Hz.toFixed(1)} Hz</span><span className="l">tuning {formatCents(tuningOffsetCents)} from A440</span></div>
        <div className="stat"><span className="v">{mm}:{ss}</span><span className="l">analyzed length</span></div>
        <div className="stat"><span className="v">{rmsDb.toFixed(0)} dB</span><span className="l">RMS level</span></div>
      </div>
    </div>
  );
}

export function FrameworkCard({ scores, features }: { scores: TraditionScores; features: TraditionFeatures }) {
  const rows: Array<[string, number, string]> = [
    ['Western / harmonic', scores.western, 'chord changes, triadic harmony'],
    ['Indian classical', scores.indian, 'drone, glides (meend / gamaka), static harmony'],
    ['Arabic / maqam', scores.arabic, 'quarter-tone (neutral) intervals'],
    ['East Asian pentatonic', scores.eastAsian, 'five-note pitch sets'],
  ];
  const top = rows.reduce((a, b) => (b[1] > a[1] ? b : a));
  return (
    <div className="card">
      <div className="card-head"><h3>Musical framework (heuristic)</h3></div>
      <div style={{ marginBottom: 10 }}>Sounds most like <strong>{top[0]}</strong> <span className="muted">— {top[2]}</span></div>
      <div className="bars">
        {rows.map(([name, v]) => (
          <div className={`bar-row ${name === top[0] ? 'accent' : ''}`} key={name}>
            <span>{name}</span>
            <div className="track"><div style={{ width: `${Math.round(v * 100)}%` }} /></div>
            <span className="mono">{Math.round(v * 100)}%</span>
          </div>
        ))}
      </div>
      <div className="hint" style={{ marginTop: 10 }}>
        quarter-tone energy {Math.round(features.quarterToneIndex * 100)}% · quarter-tone melody notes {Math.round(features.melodyQuarterToneFraction * 100)}% · glide index {Math.round(features.glideIndex * 100)}% · {features.chordChangeRate.toFixed(0)} chord changes/min · drone {Math.round(features.droneIndex * 100)}%
      </div>
    </div>
  );
}

export function ProgressBar({ progress, stage }: { progress: number; stage: string }) {
  return (
    <div className="card progress" aria-live="polite">
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{stage}</span><span className="mono">{Math.round(progress * 100)}%</span></div>
      <div className="bar"><div style={{ width: `${Math.round(progress * 100)}%` }} /></div>
    </div>
  );
}
