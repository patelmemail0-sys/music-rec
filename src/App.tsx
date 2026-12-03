import { useEffect, useMemo, useState } from 'react';
import type { AudioSource, Layer } from './types';
import { InputPanel } from './components/InputPanel';
import { Waveform } from './components/Waveform';
import { KeyCard, TempoCard, FrameworkCard, ProgressBar } from './components/Overview';
import { ScaleMatches } from './components/ScaleMatches';
import { HarmonicsCard } from './components/HarmonicsCard';
import { NotationPanel } from './components/NotationPanel';
import { ChordTimeline } from './components/ChordTimeline';
import { TransposePanel } from './components/TransposePanel';
import { useAnalysis } from './hooks/useAnalysis';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import type { KeyEstimate, Mode } from './theory/key';
import type { NotationContext, NotationSystem } from './theory/notation';
import { fitScales, bestPerTradition, scalePitchClasses, type ScaleMatch } from './theory/scaleFit';
import { melakarta, melakartaForSemitones } from './theory/scales';
import { traditionScores } from './audio/features';
import { transposeKey } from './theory/transpose';
import { mod, keyPrefersFlats } from './theory/pitch';

export default function App() {
  const [source, setSource] = useState<AudioSource | null>(null);
  const { status, analyzeBlob } = useAnalysis();
  const player = useAudioPlayer(source?.url ?? null);

  const [keyOverride, setKeyOverride] = useState<{ tonicPc: number; mode: Mode } | null>(null);
  const [system, setSystem] = useState<NotationSystem>('western');
  const [layer, setLayer] = useState<Layer>('melody');
  const [transpose, setTranspose] = useState(0);
  const [selectedScale, setSelectedScale] = useState<{ id: string; tonicPc: number } | null>(null);

  const result = status.state === 'done' ? status.result : null;
  const busy = status.state === 'decoding' || status.state === 'analyzing';

  const onSource = (s: AudioSource) => {
    if (source?.url.startsWith('blob:')) URL.revokeObjectURL(source.url);
    setSource(s);
    setKeyOverride(null); setTranspose(0); setSelectedScale(null);
    void analyzeBlob(s.blob);
  };

  useEffect(() => { if (result) setLayer('melody'); }, [result]);

  const keyEst = useMemo(() => {
    if (!result) return null;
    const base: KeyEstimate = keyOverride
      ? (result.keys.find((k) => k.tonicPc === keyOverride.tonicPc && k.mode === keyOverride.mode) ?? result.keys[0])
      : result.keys[0];
    return base;
  }, [result, keyOverride]);

  const matches = useMemo(() => {
    if (!result || !keyEst) return [];
    return fitScales(result.chroma24).filter((m) => m.tonicPc === keyEst.tonicPc);
  }, [result, keyEst]);
  const perTradition = useMemo(() => bestPerTradition(matches, 3), [matches]);
  const selected: ScaleMatch | null = useMemo(() => {
    if (!matches.length) return null;
    if (selectedScale) {
      const m = matches.find((x) => x.scale.id === selectedScale.id && x.tonicPc === selectedScale.tonicPc);
      if (m) return m;
    }
    return matches[0];
  }, [matches, selectedScale]);
  const scalePcs = useMemo(() => (selected ? scalePitchClasses(selected.scale, selected.tonicPc) : []), [selected]);

  const scores = useMemo(() => {
    if (!result) return null;
    const pent = perTradition['east-asian'][0]?.coverage ?? 0;
    const pentWestern = perTradition.western[0]?.scale.degrees.length === 5 ? 1 : 0;
    return traditionScores(result.features, Math.max(0, pent - 0.15) * (0.6 + 0.4 * pentWestern));
  }, [result, perTradition]);

  // Middle octave = the tonic octave that holds the most melody time.
  const tonicMidiRef = useMemo(() => {
    if (!result || !keyEst) return 60;
    if (!result.melody.length) return keyEst.tonicPc + 60;
    const weights = new Map<number, number>();
    for (const n of result.melody) {
      const ref = keyEst.tonicPc + 12 * Math.floor((n.midi - keyEst.tonicPc) / 12);
      weights.set(ref, (weights.get(ref) ?? 0) + (n.end - n.start));
    }
    return [...weights.entries()].sort((a, b) => b[1] - a[1])[0][0];
  }, [result, keyEst]);

  const melaInfo = useMemo(() => {
    if (!selected) return undefined;
    if (selected.scale.melakarta) return melakarta(selected.scale.melakarta);
    const c = perTradition.carnatic[0];
    if (c?.scale.melakarta) return melakarta(c.scale.melakarta);
    const semis = new Set(scalePcs.map((p) => mod(p - selected.tonicPc, 12)));
    return melakartaForSemitones(semis);
  }, [selected, perTradition, scalePcs]);

  const transposedKey = keyEst ? transposeKey(keyEst, transpose) : null;
  const ctx: NotationContext | null = keyEst && transposedKey ? {
    system,
    tonicPc: transposedKey.tonicPc,
    tonicMidiRef: tonicMidiRef + transpose,
    preferFlats: keyPrefersFlats(transposedKey.tonicPc, keyEst.mode),
    melakarta: melaInfo,
  } : null;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="logo"><svg width="22" height="22" viewBox="0 0 64 64"><path d="M24 44V18l20-4v26" stroke="#7cf0c8" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx="19" cy="45" r="6" fill="#7cf0c8" /><circle cx="39" cy="41" r="6" fill="#7cf0c8" /></svg></div>
          <div>
            <h1>Music Rec</h1>
            <div className="muted" style={{ fontSize: '.85rem' }}>Any audio → notation → any scale</div>
          </div>
        </div>
        <div className="tagline">Upload a song, record live, or search a track. Get its key, chords, melody and harmonics, then read the same music as Western staff, Hindustani or Carnatic sargam, Arabic maqam names, solfège or jianpu — and transpose it visually.</div>
      </header>

      <InputPanel onSource={onSource} busy={busy} />

      {source && (
        <section className="card player">
          <div className="source-banner">
            {source.artworkUrl && <img src={source.artworkUrl} alt="" />}
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{source.name}</div>
              <div className="muted" style={{ fontSize: '.85rem' }}>{source.subtitle}</div>
            </div>
            <div className="player-controls">
              <button className="btn" onClick={player.toggle} disabled={!player.duration}>{player.playing ? '❚❚ Pause' : '▶ Play'}</button>
              <span className="mono muted">{fmt(player.currentTime)} / {fmt(player.duration || result?.duration || 0)}</span>
            </div>
          </div>
          {result && (
            <Waveform peaks={result.waveform} duration={result.duration} currentTime={player.currentTime} onSeek={player.seek} curve={result.melodyCurve} beats={result.tempo.beats} />
          )}
        </section>
      )}

      {status.state === 'decoding' && <ProgressBar progress={0} stage="Decoding audio" />}
      {status.state === 'analyzing' && <ProgressBar progress={status.progress} stage={status.stage} />}
      {status.state === 'error' && <div className="error">{status.message}</div>}

      {result && keyEst && scores && ctx && transposedKey && (
        <>
          <section>
            <div className="card-head"><h2>2 · What the audio is</h2></div>
            <div className="grid cols-3">
              <KeyCard keys={result.keys} tonicPc={keyEst.tonicPc} mode={keyEst.mode} onPick={(k) => { setKeyOverride({ tonicPc: k.tonicPc, mode: k.mode }); setSelectedScale(null); }} />
              <TempoCard tempo={result.tempo} tuningOffsetCents={result.tuningOffsetCents} a4Hz={result.a4Hz} duration={result.duration} rmsDb={result.rmsDb} />
              <FrameworkCard scores={scores} features={result.features} />
            </div>
          </section>

          <ScaleMatches perTradition={perTradition} selected={selected} onSelect={(m) => setSelectedScale({ id: m.scale.id, tonicPc: m.tonicPc })} preferFlats={keyEst.preferFlats} tonicMidiRef={tonicMidiRef} />

          <HarmonicsCard result={result} tonicPc={keyEst.tonicPc} mode={keyEst.mode} preferFlats={keyEst.preferFlats} />

          <NotationPanel
            result={result}
            system={system}
            onSystem={setSystem}
            layer={layer}
            onLayer={setLayer}
            ctx={ctx}
            keyEst={{ tonicPc: transposedKey.tonicPc, mode: keyEst.mode, preferFlats: transposedKey.preferFlats }}
            transpose={transpose}
            chordsLikely={scores.western >= Math.max(scores.indian, scores.arabic, scores.eastAsian)}
          />

          <ChordTimeline chords={result.chords} duration={result.duration} currentTime={player.currentTime} onSeek={player.seek} keyEst={{ tonicPc: keyEst.tonicPc, mode: keyEst.mode }} ctx={ctx} transpose={transpose} />

          <TransposePanel result={result} transpose={transpose} onTranspose={setTranspose} keyEst={{ tonicPc: keyEst.tonicPc, mode: keyEst.mode, preferFlats: keyEst.preferFlats }} scalePcs={scalePcs} ctx={ctx} player={player} />
        </>
      )}

      <footer>
        <p>All analysis happens locally in your browser (Web Audio + a worker). Key finding uses Krumhansl–Kessler profiles; chords use template matching on tuning-corrected chroma; the melody is the predominant pitch via harmonic salience; the bass line is tracked with YIN on a low-passed signal. Arabic maqam detection relies on quarter-tone (24-bin) chroma. Transcription of a full mix is approximate — vocals and instruments are not separated.</p>
      </footer>
    </div>
  );
}

function fmt(t: number): string {
  if (!Number.isFinite(t)) return '0:00';
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
