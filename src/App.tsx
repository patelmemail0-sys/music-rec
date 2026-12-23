import { useEffect, useMemo, useRef, useState } from 'react';
import type { AudioSource, Layer } from './types';
import { InputPanel } from './components/InputPanel';
import { Waveform } from './components/Waveform';
import { SheetHeader, ProgressBar } from './components/Overview';
import { ScaleMatches } from './components/ScaleMatches';
import { DetailsTab } from './components/HarmonicsCard';
import { NotationPanel } from './components/NotationPanel';
import { ChordTimeline, ChordSummary } from './components/ChordTimeline';
import { TransposeControls, TransposeTab } from './components/TransposePanel';
import { Ladder, EmptyLadder } from './components/Ladder';
import { useAnalysis } from './hooks/useAnalysis';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import type { KeyEstimate, Mode } from './theory/key';
import type { NotationContext, NotationSystem } from './theory/notation';
import { fitScales, bestPerTradition, scalePitchClasses, type ScaleMatch } from './theory/scaleFit';
import { melakarta, melakartaForSemitones } from './theory/scales';
import { traditionScores } from './audio/features';
import { transposeKey } from './theory/transpose';
import { mod, keyPrefersFlats } from './theory/pitch';
import { takeHandoff } from './handoff';

type Tab = 'notation' | 'chords' | 'transpose' | 'details';
const TABS: Array<[Tab, string]> = [['notation', 'Notation'], ['chords', 'Chords'], ['transpose', 'Transpose'], ['details', 'Details']];

export default function App() {
  const [source, setSource] = useState<AudioSource | null>(null);
  const { status, analyzeBlob } = useAnalysis();
  const player = useAudioPlayer(source?.url ?? null);

  const [keyOverride, setKeyOverride] = useState<{ tonicPc: number; mode: Mode } | null>(null);
  const [system, setSystem] = useState<NotationSystem>('western');
  const [layer, setLayer] = useState<Layer>('melody');
  const [transpose, setTranspose] = useState(0);
  const [selectedScale, setSelectedScale] = useState<{ id: string; tonicPc: number } | null>(null);
  const [tab, setTab] = useState<Tab>('notation');
  const [choosing, setChoosing] = useState(true);

  const result = status.state === 'done' ? status.result : null;
  const busy = status.state === 'decoding' || status.state === 'analyzing';

  const onSource = (s: AudioSource) => {
    if (source?.url.startsWith('blob:')) URL.revokeObjectURL(source.url);
    setSource(s);
    setKeyOverride(null); setTranspose(0); setSelectedScale(null); setTab('notation');
    setChoosing(false);
    void analyzeBlob(s.blob);
  };

  useEffect(() => { if (result) setLayer('melody'); }, [result]);

  // A file dropped on the landing page arrives here through IndexedDB.
  const onSourceRef = useRef(onSource);
  onSourceRef.current = onSource;
  useEffect(() => {
    let cancelled = false;
    takeHandoff().then((f) => {
      if (!f || cancelled) return;
      onSourceRef.current({ kind: 'file', name: f.name, subtitle: `${(f.size / 1e6).toFixed(1)} MB · ${f.type || 'audio'}`, blob: f, url: URL.createObjectURL(f) });
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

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

  // The note sounding under the playhead, so the ladder and the letter grid can light it.
  const nowMidi = useMemo(() => {
    if (!result) return null;
    const t = player.currentTime;
    const notes = layer === 'bass' ? result.bass : result.melody;
    const n = notes.find((x) => x.start <= t && t < x.end);
    return n ? n.midi : null;
  }, [result, layer, player.currentTime]);

  const ready = !!(result && keyEst && scores && ctx && transposedKey);
  const showInput = choosing || !source;

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="./" aria-label="Music Rec home">
          <span className="mark" aria-hidden="true" />
          <h1>Music Rec</h1>
          <span className="sub">Analysis window</span>
        </a>
        <div className="transport">
          {source ? (
            <>
              {source.artworkUrl && <img src={source.artworkUrl} alt="" />}
              <div className="who"><b>{source.name}</b>{source.subtitle && <span>{source.subtitle}</span>}</div>
              <button type="button" className="btn" onClick={player.toggle} disabled={!player.duration} aria-label={player.playing ? 'Pause' : 'Play'}>
                <svg className="glyph" viewBox="0 0 12 12" aria-hidden="true" width="12" height="12">{player.playing ? <path d="M2 1.5h3v9H2zM7 1.5h3v9H7z" fill="currentColor" /> : <path d="M2.5 1.5v9l7.5-4.5z" fill="currentColor" />}</svg>{player.playing ? 'Pause' : 'Play'}
              </button>
              <span className="time">{fmt(player.currentTime)} / {fmt(player.duration || result?.duration || 0)}</span>
            </>
          ) : (
            <span className="time">No recording yet</span>
          )}
        </div>
        <div className="actions">
          {source && !showInput && <button type="button" className="btn quiet" onClick={() => setChoosing(true)}>Another recording</button>}
        </div>
      </header>

      <div className="workspace">
        <main className="sheet" aria-live="polite">
          {showInput && <InputPanel onSource={onSource} busy={busy} hasResult={!!result} onClose={result ? () => setChoosing(false) : undefined} />}
          {!showInput && (status.state === 'decoding' || status.state === 'analyzing') && source && (
            <>
              <div className="sheet-head"><div><h2>{source.name}</h2>{source.subtitle && <div className="sub">{source.subtitle}</div>}</div></div>
              <div className="sheet-body">
                {status.state === 'decoding' ? <ProgressBar progress={0} stage="Decoding the audio" /> : <ProgressBar progress={status.progress} stage={status.stage} />}
                <p className="note">Key, tempo, chords, melody and bass are read in a worker on this device. A few seconds for a song; longer files are read up to ten minutes in.</p>
              </div>
            </>
          )}
          {!showInput && status.state === 'error' && (
            <div className="sheet-body">
              <div className="error" role="alert">{status.message}</div>
              <div className="row"><button type="button" className="btn primary" onClick={() => setChoosing(true)}>Choose another recording</button></div>
            </div>
          )}
          {!showInput && ready && result && keyEst && scores && ctx && transposedKey && source && (
            <>
              <SheetHeader title={source.name} subtitle={source.subtitle} keyEst={keyEst} detected={keyEst === result.keys[0]} tempo={result.tempo} tuningOffsetCents={result.tuningOffsetCents} a4Hz={result.a4Hz} duration={result.duration} />
              <div className="strip"><Waveform peaks={result.waveform} duration={result.duration} currentTime={player.currentTime} onSeek={player.seek} curve={result.melodyCurve} beats={result.tempo.beats} /></div>
              <div className="tabs" role="tablist" aria-label="Sheet">
                {TABS.map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={tab === id} aria-controls={`tab-${id}`} onClick={() => setTab(id)}>
                    {label}{id === 'chords' && <small>{result.chords.filter((c) => c.rootPc >= 0).length}</small>}
                  </button>
                ))}
              </div>
              <div className="sheet-body" role="tabpanel" id={`tab-${tab}`}>
                {tab === 'notation' && (
                  <NotationPanel
                    result={result}
                    system={system}
                    onSystem={setSystem}
                    layer={layer}
                    onLayer={setLayer}
                    ctx={ctx}
                    keyEst={{ tonicPc: transposedKey.tonicPc, mode: keyEst.mode, preferFlats: transposedKey.preferFlats }}
                    transpose={transpose}
                    currentTime={player.currentTime}
                    chordsLikely={scores.western >= Math.max(scores.indian, scores.arabic, scores.eastAsian)}
                  />
                )}
                {tab === 'chords' && (
                  <>
                    <ChordTimeline chords={result.chords} duration={result.duration} currentTime={player.currentTime} onSeek={player.seek} keyEst={{ tonicPc: keyEst.tonicPc, mode: keyEst.mode, preferFlats: keyEst.preferFlats }} ctx={ctx} transpose={transpose} />
                    <p className="note">One block per chord, as the recording plays. Click a block to go there.</p>
                    <ChordSummary chords={result.chords} keyEst={{ tonicPc: keyEst.tonicPc, mode: keyEst.mode, preferFlats: keyEst.preferFlats }} ctx={ctx} transpose={transpose} />
                  </>
                )}
                {tab === 'transpose' && (
                  <TransposeTab result={result} transpose={transpose} keyEst={{ tonicPc: keyEst.tonicPc, mode: keyEst.mode, preferFlats: keyEst.preferFlats }} scalePcs={scalePcs} ctx={ctx} />
                )}
                {tab === 'details' && (
                  <DetailsTab result={result} scores={scores} tonicPc={keyEst.tonicPc} mode={keyEst.mode} preferFlats={keyEst.preferFlats} />
                )}
              </div>
            </>
          )}
        </main>

        <aside className="rail" aria-label="Key and transposition">
          <section className="panel">
            {ready && result && keyEst && ctx ? (
              <>
                <Ladder
                  ctx={ctx}
                  original={{ tonicPc: keyEst.tonicPc, mode: keyEst.mode }}
                  transpose={transpose}
                  scaleCents={selected ? selected.scale.degrees.map((d) => mod(d, 1200)) : []}
                  scaleName={selected?.scale.name}
                  keys={result.keys}
                  current={keyEst}
                  onPickKey={(k) => { setKeyOverride({ tonicPc: k.tonicPc, mode: k.mode }); setSelectedScale(null); }}
                  onSystem={setSystem}
                  nowMidi={nowMidi}
                />
                <TransposeControls result={result} transpose={transpose} onTranspose={setTranspose} keyEst={{ tonicPc: keyEst.tonicPc, mode: keyEst.mode, preferFlats: keyEst.preferFlats }} player={player} />
              </>
            ) : (
              <EmptyLadder busy={busy} />
            )}
          </section>
          {ready && keyEst && (
            <ScaleMatches perTradition={perTradition} selected={selected} onSelect={(m) => setSelectedScale({ id: m.scale.id, tonicPc: m.tonicPc })} preferFlats={keyEst.preferFlats} tonicMidiRef={tonicMidiRef} />
          )}
        </aside>
      </div>

      <footer>
        <p>Everything is read on this device; no audio is uploaded. <a href="./privacy.html">Privacy</a> · <a href="./">About Music Rec</a></p>
      </footer>
    </div>
  );
}

function fmt(t: number): string {
  if (!Number.isFinite(t)) return '0:00';
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
