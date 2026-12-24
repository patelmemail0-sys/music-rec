import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AudioSource, Layer } from './types';
import { InputPanel } from './components/InputPanel';
import { Waveform } from './components/Waveform';
import { KeyCard, TempoCard, FrameworkCard, ProgressBar } from './components/Overview';
import { ScaleMatches } from './components/ScaleMatches';
import { RagaCard, RagaSummary } from './components/RagaCard';
import { HarmonicsCard } from './components/HarmonicsCard';
import { NotationPanel } from './components/NotationPanel';
import { ChordTimeline } from './components/ChordTimeline';
import { TransposePanel } from './components/TransposePanel';
import { Segmented, type SegOption } from './components/Segmented';
import { Dock } from './components/Dock';
import { Icon } from './components/Icon';
import { Reveal } from './components/Reveal';
import { useAnalysis } from './hooks/useAnalysis';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import type { KeyEstimate, Mode } from './theory/key';
import type { NotationContext, NotationSystem } from './theory/notation';
import { fitScales, bestPerTradition, scalePitchClasses, type ScaleMatch, pentatonicCoverage } from './theory/scaleFit';
import { melakarta, melakartaForSemitones } from './theory/scales';
import { dronePresence, fitRagas, phraseEvidence } from './theory/ragaFit';
import { LEARNED, RAGA_MODEL } from './theory/ragas/model';
import { traditionScores } from './audio/features';
import { transposeKey } from './theory/transpose';
import { mod, keyPrefersFlats } from './theory/pitch';

type Tab = 'overview' | 'scales' | 'notation' | 'transpose';
const TABS: SegOption<Tab>[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'scales', label: 'Scales' },
  { value: 'notation', label: 'Notation' },
  { value: 'transpose', label: 'Transpose' },
];

export default function App() {
  const [source, setSource] = useState<AudioSource | null>(null);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const tabsAnchor = useRef<HTMLDivElement>(null);
  const scrollOnTab = useRef(false);
  const onTab = useCallback((t: Tab) => { scrollOnTab.current = true; setTab(t); }, []);
  // Switching tabs while scrolled past the bar would open the new panel mid-way: once the new panel is in the DOM,
  // bring the bar back to its resting spot. (Scroll anchoring is off on .shell so the swap itself does not move the page.)
  useLayoutEffect(() => {
    if (!scrollOnTab.current) return;
    scrollOnTab.current = false;
    const a = tabsAnchor.current;
    if (!a) return;
    const top = a.getBoundingClientRect().top + window.scrollY - 14;
    // Instant, inside the layout effect: a smooth scroll here is cancelled when the shorter panel shrinks the document.
    if (window.scrollY > top + 1) window.scrollTo({ top, behavior: 'auto' });
  }, [tab]);
  const { status, analyzeBlob } = useAnalysis();
  const player = useAudioPlayer(source?.url ?? null);

  const [keyOverride, setKeyOverride] = useState<{ tonicPc: number; mode: Mode } | null>(null);
  const [system, setSystem] = useState<NotationSystem>('western');
  const [layer, setLayer] = useState<Layer>('melody');
  const [transpose, setTranspose] = useState(0);
  const [shiftOriginal, setShiftOriginal] = useState(false);
  const [selectedScale, setSelectedScale] = useState<{ id: string; tonicPc: number } | null>(null);

  const result = status.state === 'done' ? status.result : null;
  const busy = status.state === 'decoding' || status.state === 'analyzing';

  const onSource = (s: AudioSource) => {
    if (source?.url.startsWith('blob:')) URL.revokeObjectURL(source.url);
    setSource(s);
    setChooserOpen(false);
    setKeyOverride(null); setTranspose(0); setSelectedScale(null); setShiftOriginal(false);
    void analyzeBlob(s.blob);
  };

  useEffect(() => { if (result) { setLayer('melody'); setTab('overview'); } }, [result]);

  // Pitch-shifted preview of the original audio (via playback rate, so tempo changes too). Owned here rather than by
  // the Transpose tab so leaving that tab never strands the player at a shifted rate.
  const { setRate } = player;
  useEffect(() => { setRate(shiftOriginal ? Math.pow(2, transpose / 12) : 1, !shiftOriginal); }, [shiftOriginal, transpose, setRate]);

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

  // Raga music often avoids or weakens its own tonic, which misleads a Western key finder, so Sa is first looked for in
  // the drone and the melody without the key's help.
  const freeRagaFit = useMemo(() => (result ? fitRagas(result.melodyCurve, { drone: dronePresence(result.chromagram), model: RAGA_MODEL }) : null), [result]);

  const scores = useMemo(() => {
    if (!result) return null;
    const pent = pentatonicCoverage(matches);
    const pentWestern = perTradition.western[0]?.scale.degrees.length === 5 ? 1 : 0;
    return traditionScores(result.features, Math.max(0, pent - 0.15) * (0.6 + 0.4 * pentWestern), freeRagaFit ? phraseEvidence(freeRagaFit, RAGA_MODEL) : 0);
  }, [result, matches, perTradition, freeRagaFit]);

  // A tonic the user picked wins, and a recording that behaves like Western music keeps the key's tonic.
  const indian = scores !== null && scores.indian > scores.western;
  const saPc = keyOverride?.tonicPc ?? (indian ? undefined : keyEst?.tonicPc);
  const ragaFit = useMemo(() => (result && saPc !== undefined ? fitRagas(result.melodyCurve, { saPc, model: RAGA_MODEL }) : freeRagaFit), [result, saPc, freeRagaFit]);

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

  const chooser = <InputPanel onSource={onSource} busy={busy} onCancel={source ? () => setChooserOpen(false) : undefined} />;

  return (
    <>
      <div className="ambient" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <div className="shell">
        <header className="top">
          <a className="brand" href="./" aria-label="Music Rec home">
            <span className="mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18"><rect x="2" y="2.5" width="20" height="5.5" rx="2.75" fill="currentColor" /><rect x="2" y="9.25" width="14" height="5.5" rx="2.75" fill="currentColor" /><rect x="2" y="16" width="8" height="5.5" rx="2.75" fill="currentColor" /></svg>
            </span>
            <span className="name">Music Rec</span>
          </a>
          <div className="top-note"><span className="txt">Analysis runs on your device</span></div>
        </header>

        {!source && (
          <>
            <section className="hero">
              <h1 className="display">Hear a recording.<br />Read it in <em>any notation</em>.</h1>
              <p className="lede">Upload, record or search a track. Music Rec finds its key, chords, melody and harmonics, writes the same music in four notation systems, and transposes it.</p>
            </section>
            {chooser}
          </>
        )}

        {source && (
          <section className="panel player" aria-label="Current recording">
            <div className="source-row">
              {source.artworkUrl
                ? <img className="source-art" src={source.artworkUrl} alt="" />
                : <div className="source-art" aria-hidden="true"><Icon name={source.kind === 'recording' ? 'mic' : 'waveform'} size={20} /></div>}
              <div className="source-meta">
                <div className="name">{source.name}</div>
                <div className="sub">{source.subtitle}</div>
              </div>
              {result && keyEst && <span className="chip accent">{keyEst.name}</span>}
              {result && <span className="chip quiet">{Math.round(result.tempo.bpm)} BPM</span>}
              <button className="btn ghost sm" onClick={() => setChooserOpen((o) => !o)}>
                <Icon name={chooserOpen ? 'close' : 'swap'} size={14} />{chooserOpen ? 'Keep this one' : 'Change source'}
              </button>
            </div>
            {result
              ? <Waveform peaks={result.waveform} duration={result.duration} player={player} curve={result.melodyCurve} beats={result.tempo.beats} />
              : <div className="wave-skeleton" aria-hidden="true" />}
          </section>
        )}

        {source && chooserOpen && chooser}

        {status.state === 'decoding' && <ProgressBar stage="Decoding audio" />}
        {status.state === 'analyzing' && <ProgressBar progress={status.progress} stage={status.stage} />}
        {status.state === 'error' && <div className="notice error" role="alert">{status.message}</div>}

        {result && keyEst && scores && ctx && transposedKey && (
          <>
            <div className="tabs-anchor" ref={tabsAnchor} aria-hidden="true" />
            <div className="tabs-bar">
              <Segmented variant="tabs" options={TABS} value={tab} onChange={onTab} ariaLabel="Analysis sections" />
            </div>

            <div className="tabpanel" key={tab} role="tabpanel">
              {tab === 'overview' && (
                <>
                  <Reveal i={0}>
                    <section className="panel">
                      <div className="panel-head">
                        <h2>What the audio is</h2>
                        <span className="sub">Key, tempo, tuning and the musical framework the recording behaves like.</span>
                      </div>
                      <div className="grid overview">
                        <KeyCard keys={result.keys} tonicPc={keyEst.tonicPc} mode={keyEst.mode} onPick={(k) => { setKeyOverride(k === result.keys[0] ? null : { tonicPc: k.tonicPc, mode: k.mode }); setSelectedScale(null); }} />
                        <TempoCard tempo={result.tempo} tuningOffsetCents={result.tuningOffsetCents} a4Hz={result.a4Hz} duration={result.duration} rmsDb={result.rmsDb} />
                        <FrameworkCard scores={scores} features={result.features} />
                      </div>
                    </section>
                  </Reveal>
                  {indian && ragaFit && ragaFit.matches.length > 0 && (
                    <Reveal i={1}><RagaSummary fit={ragaFit} model={RAGA_MODEL} preferFlats={keyEst.preferFlats} onOpen={() => onTab('scales')} /></Reveal>
                  )}
                  <Reveal i={2}>
                    <HarmonicsCard result={result} tonicPc={keyEst.tonicPc} mode={keyEst.mode} preferFlats={keyEst.preferFlats} />
                  </Reveal>
                </>
              )}

              {tab === 'scales' && ragaFit && (() => {
                const raga = (
                  <RagaCard
                    fit={ragaFit} model={RAGA_MODEL} trained={LEARNED !== null} indian={indian} preferFlats={keyEst.preferFlats} notationSa={keyEst.tonicPc}
                    autoSa={keyOverride ? (indian ? freeRagaFit?.saPc ?? ragaFit.saPc : result.keys[0].tonicPc) : ragaFit.saPc}
                    onUseSa={(pc) => { setKeyOverride(pc === null ? null : { tonicPc: pc, mode: result.keys.find((k) => k.tonicPc === pc)?.mode ?? keyEst.mode }); setSelectedScale(null); }}
                    onSeek={player.seek} recordedNow={source?.kind === 'recording'}
                  />
                );
                const scales = <ScaleMatches perTradition={perTradition} selected={selected} onSelect={(m) => setSelectedScale({ id: m.scale.id, tonicPc: m.tonicPc })} preferFlats={keyEst.preferFlats} tonicMidiRef={tonicMidiRef} />;
                // The raga leads when the music is Indian classical; otherwise the scale names do.
                return (
                  <>
                    <Reveal i={0}>{indian ? raga : scales}</Reveal>
                    <Reveal i={1}>{indian ? scales : raga}</Reveal>
                  </>
                );
              })()}

              {tab === 'notation' && (
                <>
                  <Reveal i={0}>
                    <NotationPanel
                      result={result}
                      system={system}
                      onSystem={setSystem}
                      layer={layer}
                      onLayer={setLayer}
                      ctx={ctx}
                      keyEst={{ tonicPc: transposedKey.tonicPc, mode: keyEst.mode, preferFlats: transposedKey.preferFlats }}
                      transpose={transpose}
                      chordsLikely={scores.western >= scores.indian}
                    />
                  </Reveal>
                  <Reveal i={1}>
                    <ChordTimeline chords={result.chords} duration={result.duration} player={player} keyEst={{ tonicPc: keyEst.tonicPc, mode: keyEst.mode }} ctx={ctx} transpose={transpose} />
                  </Reveal>
                </>
              )}

              {tab === 'transpose' && (
                <Reveal i={0}>
                  <TransposePanel result={result} transpose={transpose} onTranspose={setTranspose} shiftOriginal={shiftOriginal} onShiftOriginal={setShiftOriginal} keyEst={{ tonicPc: keyEst.tonicPc, mode: keyEst.mode, preferFlats: keyEst.preferFlats }} scalePcs={scalePcs} ctx={ctx} player={player} />
                </Reveal>
              )}
            </div>
          </>
        )}

        <footer className="foot">
          <p>Analysis runs on your device, in a worker. The key comes from Krumhansl–Kessler profiles, chords from template matching on tuning-corrected chroma, the melody from the predominant pitch by harmonic salience, and the bass line from YIN on a low-passed signal. A full mix is transcribed approximately: voices and instruments are not separated.</p>
        </footer>
      </div>

      <Dock
        player={player}
        source={source}
        duration={player.duration || result?.duration || 0}
        keyName={keyEst?.name}
        bpm={result ? Math.round(result.tempo.bpm) : undefined}
        transpose={transpose}
        shifted={shiftOriginal}
      />
    </>
  );
}
