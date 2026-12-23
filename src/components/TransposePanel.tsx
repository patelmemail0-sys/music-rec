import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnalysisResult } from '../audio/types';
import type { Mode } from '../theory/key';
import { transposeKey, semitoneIntervalName } from '../theory/transpose';
import type { NotationContext } from '../theory/notation';
import { mod, pcName, midiToName } from '../theory/pitch';
import { NoteSynth } from '../audio/synth';
import type { Player } from '../hooks/useAudioPlayer';
import { Piano } from './Piano';
import { CircleOfFifths } from './CircleOfFifths';
import { T } from '../theme';

interface ControlProps {
  result: AnalysisResult;
  transpose: number;
  onTranspose: (n: number) => void;
  keyEst: { tonicPc: number; mode: Mode; preferFlats: boolean };
  player: Player;
}

/** The rail's transposition: slide the ladder, then hear the transcription. */
export function TransposeControls({ result, transpose, onTranspose, keyEst, player }: ControlProps) {
  const synthRef = useRef<NoteSynth | null>(null);
  const [synthPlaying, setSynthPlaying] = useState(false);
  const [layers, setLayers] = useState({ melody: true, bass: true, chords: true });
  const [shiftOriginal, setShiftOriginal] = useState(false);

  useEffect(() => () => synthRef.current?.stop(), []);

  // Pitch-shifted preview of the original audio (via playback rate; tempo changes too).
  useEffect(() => {
    player.setRate(shiftOriginal ? Math.pow(2, transpose / 12) : 1, !shiftOriginal);
  }, [shiftOriginal, transpose, player]);

  const toggleSynth = () => {
    if (!synthRef.current) synthRef.current = new NoteSynth();
    const s = synthRef.current;
    if (synthPlaying) { s.stop(); setSynthPlaying(false); return; }
    s.play(
      { melody: layers.melody ? result.melody : undefined, bass: layers.bass ? result.bass : undefined, chords: layers.chords ? result.chords : undefined },
      { transpose, startAt: player.currentTime, onEnd: () => setSynthPlaying(false), onTime: (t) => { if (Math.abs(t - player.currentTime) > 0.3) player.seek(t); } },
    );
    setSynthPlaying(true);
  };

  return (
    <>
      <div className="transpose">
        <div className="head"><b>Transpose</b><span className={transpose ? 'interval' : ''}>{transpose === 0 ? 'as recorded' : semitoneIntervalName(transpose)}</span></div>
        <div className="slider-row">
          <button type="button" className="btn icon" onClick={() => onTranspose(Math.max(-12, transpose - 1))} aria-label="Down one semitone" disabled={transpose <= -12}>−</button>
          <div>
            <input type="range" min={-12} max={12} step={1} value={transpose} onChange={(e) => onTranspose(Number(e.target.value))} aria-label="Transposition in semitones" aria-valuetext={`${transpose > 0 ? '+' : ''}${transpose} semitones`} />
            <div className="ticks" aria-hidden="true"><span>−12</span><span>−6</span><span>0</span><span>+6</span><span>+12</span></div>
          </div>
          <button type="button" className="btn icon" onClick={() => onTranspose(Math.min(12, transpose + 1))} aria-label="Up one semitone" disabled={transpose >= 12}>+</button>
        </div>
        <div className="row">
          <button type="button" className="btn small quiet" onClick={() => onTranspose(0)} disabled={transpose === 0}>Reset</button>
          <button type="button" className="btn small quiet" onClick={() => onTranspose(mod(-keyEst.tonicPc + 6, 12) - 6)} title="Move the keynote to C">Keynote to C</button>
          <button type="button" className="btn small quiet" onClick={() => onTranspose(mod(9 - keyEst.tonicPc + 6, 12) - 6)} title="Move the keynote to A">Keynote to A</button>
        </div>
      </div>
      <div className="hear">
        <div className="head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><b>Hear it</b><span className="hint">a synth plays the transcription{transpose ? ', transposed' : ''}</span></div>
        <div className="row" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <button type="button" className={`btn ${synthPlaying ? 'active' : 'primary'}`} onClick={toggleSynth}>{synthPlaying ? 'Stop' : 'Play the transcription'}</button>
          <div className="checks">
            <label><input type="checkbox" checked={layers.melody} onChange={(e) => setLayers({ ...layers, melody: e.target.checked })} /> melody</label>
            <label><input type="checkbox" checked={layers.bass} onChange={(e) => setLayers({ ...layers, bass: e.target.checked })} /> bass</label>
            <label><input type="checkbox" checked={layers.chords} onChange={(e) => setLayers({ ...layers, chords: e.target.checked })} /> chords</label>
          </div>
        </div>
        <label className="check-line"><input type="checkbox" checked={shiftOriginal} onChange={(e) => setShiftOriginal(e.target.checked)} /><span>Pitch-shift the recording itself while it plays; its speed changes too.</span></label>
      </div>
    </>
  );
}

interface TabProps {
  result: AnalysisResult;
  transpose: number;
  keyEst: { tonicPc: number; mode: Mode; preferFlats: boolean };
  scalePcs: number[];
  ctx: NotationContext;
}

const VOICE_RANGES: Array<[string, number, number]> = [
  ['Bass', 40, 64], ['Baritone', 43, 67], ['Tenor', 48, 72], ['Alto', 53, 77], ['Mezzo', 57, 81], ['Soprano', 60, 84],
];

/** The transpose tab: the two keys on a keyboard, on the circle of fifths and against voice ranges. */
export function TransposeTab({ result, transpose, keyEst, scalePcs }: TabProps) {
  const newKey = transposeKey(keyEst, transpose);
  const origSet = useMemo(() => new Set(scalePcs), [scalePcs]);
  const transSet = useMemo(() => new Set(scalePcs.map((p) => mod(p + transpose, 12))), [scalePcs, transpose]);
  const melodyRange = useMemo(() => {
    const ms = result.melody.map((n) => n.midi);
    if (!ms.length) return null;
    return { lo: Math.min(...ms), hi: Math.max(...ms) };
  }, [result.melody]);
  const RANGE_LO = 36, RANGE_HI = 90;
  const pct = (m: number) => `${((m - RANGE_LO) / (RANGE_HI - RANGE_LO)) * 100}%`;

  return (
    <>
      <div className="key-pair">
        <div><div className="l">Recorded in</div><div className="key from">{pcName(keyEst.tonicPc, keyEst.preferFlats)} {keyEst.mode}</div></div>
        <svg className="arrow" viewBox="0 0 24 12" width="24" height="12" aria-hidden="true"><path d="M1 6h20M16 1.5 21 6l-5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <div><div className="l">{transpose === 0 ? 'Not transposed' : `${transpose > 0 ? '+' : ''}${transpose} semitones`}</div><div className="key to">{newKey.name}</div></div>
      </div>
      <p className="note" style={{ textAlign: 'center', margin: '0 auto' }}>Use the slider on the ladder to move the key. Everything on this sheet follows: notation, chord names, keyboard and circle.</p>
      <div className="grid-2">
        <div>
          <h3>Keyboard · <span className="swatch" style={{ background: T.red }} />recorded scale · <span className="swatch" style={{ background: T.blue }} />transposed</h3>
          <Piano lowMidi={48} highMidi={72} original={origSet} transposed={transSet} tonicOriginal={keyEst.tonicPc} tonicTransposed={newKey.tonicPc} preferFlats={newKey.preferFlats} />
          <h3 style={{ margin: '18px 0 10px' }}>Melody range against voice types</h3>
          {melodyRange ? (
            <div className="ranges">
              {VOICE_RANGES.map(([name, lo, hi]) => (
                <div className="range-row" key={name}>
                  <span className="muted">{name}</span>
                  <div className="track" aria-hidden="true">
                    <div className="band" style={{ left: pct(lo), width: `calc(${pct(hi)} - ${pct(lo)})`, background: T.line }} />
                    <div className="band" style={{ left: pct(melodyRange.lo), width: `calc(${pct(melodyRange.hi)} - ${pct(melodyRange.lo)})`, background: T.redText, top: 3, height: 5 }} />
                    <div className="band" style={{ left: pct(melodyRange.lo + transpose), width: `calc(${pct(melodyRange.hi + transpose)} - ${pct(melodyRange.lo + transpose)})`, background: T.blueText, top: 10, height: 5 }} />
                  </div>
                </div>
              ))}
              <p className="note">The melody spans {midiToName(melodyRange.lo, keyEst.preferFlats)}–{midiToName(melodyRange.hi, keyEst.preferFlats)}{transpose ? `, ${midiToName(melodyRange.lo + transpose, newKey.preferFlats)}–${midiToName(melodyRange.hi + transpose, newKey.preferFlats)} after transposing` : ''}. The grey bands are typical voice ranges.</p>
            </div>
          ) : <div className="muted">No melody notes detected.</div>}
        </div>
        <div>
          <h3>Circle of fifths</h3>
          <CircleOfFifths originalTonicPc={keyEst.tonicPc} transposedTonicPc={newKey.tonicPc} mode={keyEst.mode} />
        </div>
      </div>
    </>
  );
}
