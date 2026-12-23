import type { KeyEstimate, Mode } from '../theory/key';
import type { TempoResult } from '../audio/tempo';
import type { TraditionFeatures, TraditionScores } from '../audio/features';
import { formatCents } from '../theory/pitch';

/** The printed part's header: title left, the facts a player reads first on the right. */
export function SheetHeader({ title, subtitle, keyEst, detected, tempo, tuningOffsetCents, a4Hz, duration }: {
  title: string; subtitle?: string; keyEst: KeyEstimate; detected: boolean; tempo: TempoResult; tuningOffsetCents: number; a4Hz: number; duration: number;
}) {
  const mm = Math.floor(duration / 60), ss = Math.round(duration % 60).toString().padStart(2, '0');
  return (
    <div className="sheet-head">
      <div>
        <h2>{title}</h2>
        {subtitle && <div className="sub">{subtitle}</div>}
      </div>
      <div className="facts">
        <span><b>{keyEst.name}</b>{detected ? ` · ${Math.round(keyEst.confidence * 100)}%` : ' · set by hand'}</span>
        <span><b>{Math.round(tempo.bpm)}</b> BPM</span>
        <span>A4 <b>{a4Hz.toFixed(a4Hz % 1 ? 1 : 0)} Hz</b>{Math.abs(tuningOffsetCents) >= 1 ? ` (${formatCents(tuningOffsetCents)})` : ''}</span>
        <span><b>{mm}:{ss}</b></span>
      </div>
    </div>
  );
}

export function FrameworkCard({ scores, features }: { scores: TraditionScores; features: TraditionFeatures }) {
  const rows: Array<[string, number, string]> = [
    ['Western, harmonic', scores.western, 'chord changes, triadic harmony'],
    ['Indian classical', scores.indian, 'drone, glides (meend, gamaka), static harmony'],
    ['Arabic, maqam', scores.arabic, 'quarter-tone (neutral) intervals'],
    ['East Asian pentatonic', scores.eastAsian, 'five-note pitch sets'],
  ];
  const top = rows.reduce((a, b) => (b[1] > a[1] ? b : a));
  return (
    <div className="stack">
      <p>Sounds most like <strong>{top[0]}</strong> <span className="muted">({top[2]})</span>. A heuristic reading of the audio's surface, not a verdict on the music.</p>
      <div className="bars">
        {rows.map(([name, v]) => (
          <div className={`bar-row ${name === top[0] ? 'accent' : ''}`} key={name}>
            <span>{name}</span>
            <div className="track"><div style={{ width: `${Math.round(v * 100)}%` }} /></div>
            <span className="v">{Math.round(v * 100)}%</span>
          </div>
        ))}
      </div>
      <p className="note">
        Quarter-tone energy {Math.round(features.quarterToneIndex * 100)}% · quarter-tone melody notes {Math.round(features.melodyQuarterToneFraction * 100)}% · glide index {Math.round(features.glideIndex * 100)}% · {features.chordChangeRate.toFixed(0)} chord changes a minute · drone {Math.round(features.droneIndex * 100)}%
      </p>
    </div>
  );
}

export function ProgressBar({ progress, stage }: { progress: number; stage: string }) {
  return (
    <div className="progress" aria-live="polite">
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{stage}</span><span className="muted">{Math.round(progress * 100)}%</span></div>
      <div className="bar"><div style={{ width: `${Math.round(progress * 100)}%` }} /></div>
    </div>
  );
}

export type { Mode };
