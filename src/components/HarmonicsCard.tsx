import { useMemo } from 'react';
import type { AnalysisResult } from '../audio/types';
import { harmonicSeries, tonicFundamental } from '../audio/harmonics';
import type { Mode } from '../theory/key';
import type { TraditionScores } from '../audio/features';
import { formatCents, pcName } from '../theory/pitch';
import { FrameworkCard } from './Overview';

/** The details tab: the overtone series, the strongest peaks, the framework heuristic and how the analysis was made. */
export function DetailsTab({ result, scores, tonicPc, mode, preferFlats }: { result: AnalysisResult; scores: TraditionScores; tonicPc: number; mode: Mode; preferFlats: boolean }) {
  const f0 = useMemo(() => tonicFundamental(result.spectrum, tonicPc, result.spectralPeaks), [result, tonicPc]);
  const partials = useMemo(() => harmonicSeries(result.spectrum, f0, 16, mode), [result, f0, mode]);
  const bestN = useMemo(() => new Set([...partials].sort((a, b) => b.energy - a.energy).slice(0, 5).map((p) => p.n)), [partials]);
  const mm = Math.floor(result.duration / 60), ss = Math.round(result.duration % 60).toString().padStart(2, '0');

  return (
    <>
      <div className="grid-2">
        <div>
          <h3>Harmonic series on {pcName(tonicPc, preferFlats)} ({f0.toFixed(1)} Hz)</h3>
          <div className="partials" role="img" aria-label="Energy of the first sixteen partials in the recording">
            {partials.map((p) => (
              <div className={`partial ${bestN.has(p.n) ? 'best' : ''}`} key={p.n} title={`${p.interval} · the natural harmonic sits ${formatCents(p.justDeviation)} from equal temperament`}>
                <div className="col" style={{ height: '100%' }}><div style={{ height: `${Math.max(3, Math.round(p.energy * 100))}%` }} /></div>
                <span className="n">{p.n}</span>
                <span>{p.name}</span>
              </div>
            ))}
          </div>
          <p className="note" style={{ marginTop: 10 }}>
            Strongest partials: {partials.filter((p) => bestN.has(p.n)).map((p) => `${p.n} (${p.name}, ${p.interval})`).join(', ')}. Partials 7, 11 and 13 fall between piano keys ({partials.filter((p) => [7, 11, 13].includes(p.n)).map((p) => formatCents(p.justDeviation)).join(', ')}).
          </p>
          <h3 style={{ margin: '18px 0 10px' }}>Strongest spectral peaks</h3>
          <div className="peaks">
            {result.spectralPeaks.map((p) => (
              <span className="chip plain" key={p.freq} style={{ opacity: 0.6 + p.energy * 0.4 }} title={`${p.freq.toFixed(1)} Hz`}>
                {p.name} <small>{formatCents(p.centsOff)}</small>
              </span>
            ))}
          </div>
        </div>
        <div>
          <h3>Musical framework (heuristic)</h3>
          <FrameworkCard scores={scores} features={result.features} />
          <h3 style={{ margin: '18px 0 10px' }}>The reading</h3>
          <table className="simple">
            <tbody>
              <tr><td className="muted">Tempo</td><td>{Math.round(result.tempo.bpm)} BPM, confidence {Math.round(result.tempo.confidence * 100)}%</td></tr>
              <tr><td className="muted">Tuning</td><td>A4 = {result.a4Hz.toFixed(1)} Hz, {formatCents(result.tuningOffsetCents)} from A440</td></tr>
              <tr><td className="muted">Length</td><td>{mm}:{ss} read</td></tr>
              <tr><td className="muted">Level</td><td>{result.rmsDb.toFixed(0)} dB RMS</td></tr>
              <tr><td className="muted">Key profile</td><td>{result.keys[0].name}, correlation {result.keys[0].correlation.toFixed(2)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <p className="note">
        How it is read: the key from Krumhansl–Kessler profiles, chords by template matching on tuning-corrected chroma, the melody from the predominant pitch by harmonic salience, the bass line from YIN on a low-passed signal, maqamat from quarter-tone (24-bin) chroma. Voices and instruments are not separated, so a full mix is transcribed approximately.
      </p>
    </>
  );
}
