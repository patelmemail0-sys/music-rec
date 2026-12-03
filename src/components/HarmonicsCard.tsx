import { useMemo } from 'react';
import type { AnalysisResult } from '../audio/types';
import { harmonicSeries, tonicFundamental } from '../audio/harmonics';
import type { Mode } from '../theory/key';
import { chordFunction, chordName, NO_CHORD_ROOT } from '../theory/chords';
import { formatCents, pcName } from '../theory/pitch';

export function HarmonicsCard({ result, tonicPc, mode, preferFlats }: { result: AnalysisResult; tonicPc: number; mode: Mode; preferFlats: boolean }) {
  const f0 = useMemo(() => tonicFundamental(result.spectrum, tonicPc, result.spectralPeaks), [result, tonicPc]);
  const partials = useMemo(() => harmonicSeries(result.spectrum, f0, 16, mode), [result, f0, mode]);
  const bestN = useMemo(() => new Set([...partials].sort((a, b) => b.energy - a.energy).slice(0, 5).map((p) => p.n)), [partials]);

  const functions = useMemo(() => {
    const total = result.chords.reduce((a, c) => a + (c.end - c.start), 0) || 1;
    const acc = new Map<string, number>();
    for (const c of result.chords) {
      if (c.rootPc === NO_CHORD_ROOT) continue;
      const f = chordFunction(c, tonicPc, mode);
      acc.set(f, (acc.get(f) ?? 0) + (c.end - c.start) / total);
    }
    return [...acc.entries()].sort((a, b) => b[1] - a[1]);
  }, [result, tonicPc, mode]);

  return (
    <section className="card">
      <div className="card-head">
        <h2>4 · Key & best-fitting harmonics</h2>
        <span className="muted">Overtone series on the tonic {pcName(tonicPc, preferFlats)} (fundamental {f0.toFixed(1)} Hz) against the measured average spectrum</span>
      </div>
      <div className="grid cols-2">
        <div>
          <h3 style={{ marginBottom: 8 }}>Harmonic series · energy present in the audio</h3>
          <div className="partials">
            {partials.map((p) => (
              <div className={`partial ${bestN.has(p.n) ? 'best' : ''}`} key={p.n} title={`${p.interval} · natural harmonic sits ${formatCents(p.justDeviation)} from 12-TET`}>
                <div className="col" style={{ height: '100%' }}><div style={{ height: `${Math.max(3, Math.round(p.energy * 100))}%` }} /></div>
                <span className="n">{p.n}</span>
                <span>{p.name}</span>
              </div>
            ))}
          </div>
          <div className="hint" style={{ marginTop: 8 }}>
            Best-fitting harmonics: {partials.filter((p) => bestN.has(p.n)).map((p) => `${p.n} (${p.name}, ${p.interval})`).join(', ')}. Natural harmonics 7, 11 and 13 fall between piano keys ({partials.filter((p) => [7, 11, 13].includes(p.n)).map((p) => formatCents(p.justDeviation)).join(', ')}).
          </div>
        </div>
        <div>
          <h3 style={{ marginBottom: 8 }}>Strongest spectral peaks</h3>
          <div className="peaks">
            {result.spectralPeaks.map((p) => (
              <span className="chip" key={p.freq} style={{ opacity: 0.5 + p.energy * 0.5 }} title={`${p.freq.toFixed(1)} Hz`}>
                {p.name} <small>{formatCents(p.centsOff)}</small>
              </span>
            ))}
          </div>
          <h3 style={{ margin: '14px 0 8px' }}>Harmonic functions in {pcName(tonicPc, preferFlats)} {mode}</h3>
          {functions.length === 0 ? <div className="muted">No chords detected</div> : (
            <div className="bars">
              {functions.slice(0, 6).map(([name, share]) => (
                <div className="bar-row" key={name}>
                  <span>{name}</span>
                  <div className="track"><div style={{ width: `${Math.round(share * 100)}%` }} /></div>
                  <span className="mono">{Math.round(share * 100)}%</span>
                </div>
              ))}
            </div>
          )}
          <div className="hint" style={{ marginTop: 8 }}>
            Most used chords: {topChords(result, preferFlats).join(' · ') || '—'}
          </div>
        </div>
      </div>
    </section>
  );
}

function topChords(result: AnalysisResult, flats: boolean): string[] {
  const acc = new Map<string, number>();
  for (const c of result.chords) {
    if (c.rootPc === NO_CHORD_ROOT) continue;
    const n = chordName(c, flats);
    acc.set(n, (acc.get(n) ?? 0) + (c.end - c.start));
  }
  return [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, d]) => `${n} (${d.toFixed(0)}s)`);
}
