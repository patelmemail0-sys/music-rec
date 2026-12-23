import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnalysisResult } from '../audio/types';
import type { Mode } from '../theory/key';
import { transposeKey, semitoneIntervalName } from '../theory/transpose';
import { labelPitchClass, type NotationContext } from '../theory/notation';
import { chordSuffix, romanNumeral, NO_CHORD_ROOT } from '../theory/chords';
import { mod, pcName, midiToName } from '../theory/pitch';
import { NoteSynth } from '../audio/synth';
import type { Player } from '../hooks/useAudioPlayer';
import { Piano } from './Piano';
import { CircleOfFifths } from './CircleOfFifths';
import { Icon } from './Icon';

interface Props {
  result: AnalysisResult;
  transpose: number;
  onTranspose: (n: number) => void;
  keyEst: { tonicPc: number; mode: Mode; preferFlats: boolean };
  scalePcs: number[];
  ctx: NotationContext;
  player: Player;
}

const VOICE_RANGES: Array<[string, number, number]> = [
  ['Bass', 40, 64], ['Baritone', 43, 67], ['Tenor', 48, 72], ['Alto', 53, 77], ['Mezzo', 57, 81], ['Soprano', 60, 84],
];

export function TransposePanel({ result, transpose, onTranspose, keyEst, scalePcs, ctx, player }: Props) {
  const newKey = transposeKey(keyEst, transpose);
  const synthRef = useRef<NoteSynth | null>(null);
  const [synthPlaying, setSynthPlaying] = useState(false);
  const [layers, setLayers] = useState({ melody: true, bass: true, chords: true });
  const [shiftOriginal, setShiftOriginal] = useState(false);
  const { setRate, getTime, seek } = player;

  useEffect(() => () => synthRef.current?.stop(), []);

  // Pitch-shifted preview of the original audio (via playback rate; tempo changes too).
  useEffect(() => {
    setRate(shiftOriginal ? Math.pow(2, transpose / 12) : 1, !shiftOriginal);
  }, [shiftOriginal, transpose, setRate]);

  const origSet = useMemo(() => new Set(scalePcs), [scalePcs]);
  const transSet = useMemo(() => new Set(scalePcs.map((p) => mod(p + transpose, 12))), [scalePcs, transpose]);

  const melodyRange = useMemo(() => {
    const ms = result.melody.map((n) => n.midi);
    if (!ms.length) return null;
    return { lo: Math.min(...ms), hi: Math.max(...ms) };
  }, [result.melody]);

  const toggleSynth = () => {
    if (!synthRef.current) synthRef.current = new NoteSynth();
    const s = synthRef.current;
    if (synthPlaying) { s.stop(); setSynthPlaying(false); return; }
    s.play(
      { melody: layers.melody ? result.melody : undefined, bass: layers.bass ? result.bass : undefined, chords: layers.chords ? result.chords : undefined },
      { transpose, startAt: getTime(), onEnd: () => setSynthPlaying(false), onTime: (t) => { if (Math.abs(t - getTime()) > 0.3) seek(t); } },
    );
    setSynthPlaying(true);
  };

  const chordLabels = (tr: number, c: NotationContext) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const seg of result.chords) {
      if (seg.rootPc === NO_CHORD_ROOT) continue;
      const label = `${labelPitchClass(mod(seg.rootPc + tr, 12), c)}${chordSuffix(seg.quality)}`;
      if (seen.has(label)) continue;
      seen.add(label);
      out.push(`${label} (${romanNumeral(seg, keyEst.tonicPc, keyEst.mode)})`);
      if (out.length >= 8) break;
    }
    return out;
  };
  const ctxOrig: NotationContext = { ...ctx, tonicPc: keyEst.tonicPc, tonicMidiRef: ctx.tonicMidiRef - transpose, preferFlats: keyEst.preferFlats };

  const RANGE_LO = 36, RANGE_HI = 90;
  const pct = (m: number) => `${((m - RANGE_LO) / (RANGE_HI - RANGE_LO)) * 100}%`;
  const origName = `${pcName(keyEst.tonicPc, keyEst.preferFlats)} ${keyEst.mode}`;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Transpose and visualize</h2>
        <span className="sub">Shift every pitch by the same interval. The notation, chords and keyboard update live.</span>
      </div>
      <div className="transpose-head">
        <div><div className="hint">Original key</div><div className="key orig">{origName}</div></div>
        <div className="arrow" aria-hidden="true"><Icon name="arrowRight" size={22} /></div>
        <div><div className="hint">Transposed key</div><div className="key next"><span className="swap" key={newKey.name}>{newKey.name}</span></div></div>
      </div>
      <div className="slider-row">
        <button className="btn icon" onClick={() => onTranspose(Math.max(-12, transpose - 1))} aria-label="Down one semitone" disabled={transpose <= -12}><Icon name="minus" size={16} /></button>
        <div>
          <input type="range" min={-12} max={12} step={1} value={transpose} onChange={(e) => onTranspose(Number(e.target.value))} aria-label="Transposition in semitones" aria-valuetext={`${transpose > 0 ? '+' : ''}${transpose} semitones, ${semitoneIntervalName(transpose)}`} />
          <div className="ticks" aria-hidden="true"><span>−12</span><span>−6</span><span>0</span><span>+6</span><span>+12</span></div>
        </div>
        <button className="btn icon" onClick={() => onTranspose(Math.min(12, transpose + 1))} aria-label="Up one semitone" disabled={transpose >= 12}><Icon name="plus" size={16} /></button>
      </div>
      <div className="row" style={{ marginBottom: 18 }}>
        <span className="chip warm">{transpose > 0 ? '+' : ''}{transpose} st · {semitoneIntervalName(transpose)}</span>
        <button className="btn ghost sm" onClick={() => onTranspose(0)} disabled={transpose === 0}><Icon name="reset" size={13} />Reset</button>
        <button className="btn sm" onClick={() => onTranspose(mod(-keyEst.tonicPc + 6, 12) - 6)} title="Move the tonic to C">Tonic to C</button>
        <button className="btn sm" onClick={() => onTranspose(mod(9 - keyEst.tonicPc + 6, 12) - 6)} title="Move the tonic to A">Tonic to A</button>
      </div>

      <div className="grid cols-2">
        <div className="card">
          <h3 style={{ marginBottom: 10 }}>Keyboard · <span style={{ color: 'var(--accent-text)' }}>original</span> vs <span style={{ color: 'var(--warm-text)' }}>transposed</span> scale tones</h3>
          <Piano lowMidi={48} highMidi={72} original={origSet} transposed={transSet} tonicOriginal={keyEst.tonicPc} tonicTransposed={newKey.tonicPc} preferFlats={newKey.preferFlats} />
          <h3 style={{ margin: '16px 0 10px' }}>Melody range vs voice types</h3>
          {melodyRange ? (
            <div className="ranges">
              {VOICE_RANGES.map(([name, lo, hi]) => (
                <div className="range-row" key={name}>
                  <span className="muted">{name}</span>
                  <div className="track">
                    <div className="band" style={{ left: pct(lo), width: `calc(${pct(hi)} - ${pct(lo)})`, background: 'rgba(122, 156, 196, 0.22)' }} />
                    <div className="band" style={{ left: pct(melodyRange.lo), width: `calc(${pct(melodyRange.hi)} - ${pct(melodyRange.lo)})`, background: 'var(--accent)', top: 3, height: 5 }} />
                    <div className="band" style={{ left: pct(melodyRange.lo + transpose), width: `calc(${pct(melodyRange.hi + transpose)} - ${pct(melodyRange.lo + transpose)})`, background: 'var(--warm)', top: 10, height: 5 }} />
                  </div>
                </div>
              ))}
              <div className="hint">Melody spans {midiToName(melodyRange.lo, keyEst.preferFlats)}–{midiToName(melodyRange.hi, keyEst.preferFlats)}, {midiToName(melodyRange.lo + transpose, newKey.preferFlats)}–{midiToName(melodyRange.hi + transpose, newKey.preferFlats)} after transposing. Blue bands are typical voice ranges.</div>
            </div>
          ) : <div className="hint">No melody notes detected.</div>}
        </div>
        <div className="card">
          <h3 style={{ marginBottom: 10 }}>Circle of fifths</h3>
          <CircleOfFifths originalTonicPc={keyEst.tonicPc} transposedTonicPc={newKey.tonicPc} mode={keyEst.mode} />
          <h3 style={{ margin: '16px 0 10px' }}>Chords</h3>
          <div className="chord-compare">
            <div><div className="hint" style={{ marginBottom: 6 }}>Original</div><div className="chord-list">{chordLabels(0, ctxOrig).map((c) => <span className="chip accent" key={c}>{c}</span>)}</div></div>
            <div><div className="hint" style={{ marginBottom: 6 }}>Transposed</div><div className="chord-list">{chordLabels(transpose, ctx).map((c) => <span className="chip warm" key={c}>{c}</span>)}</div></div>
          </div>
        </div>
      </div>

      <h3 style={{ margin: '18px 0 10px' }}>Hear it</h3>
      <div className="playback">
        <button className={`btn ${synthPlaying ? 'active' : 'primary'}`} onClick={toggleSynth}>
          <Icon name={synthPlaying ? 'stop' : 'play'} size={14} />{synthPlaying ? 'Stop transcription' : 'Play transcription (transposed)'}
        </button>
        <div className="checks">
          <label><input type="checkbox" checked={layers.melody} onChange={(e) => setLayers({ ...layers, melody: e.target.checked })} /> melody</label>
          <label><input type="checkbox" checked={layers.bass} onChange={(e) => setLayers({ ...layers, bass: e.target.checked })} /> bass</label>
          <label><input type="checkbox" checked={layers.chords} onChange={(e) => setLayers({ ...layers, chords: e.target.checked })} /> chords</label>
        </div>
        <label className="checks"><input type="checkbox" checked={shiftOriginal} onChange={(e) => setShiftOriginal(e.target.checked)} /> <span className="muted">pitch-shift the original while it plays (changes speed too)</span></label>
      </div>
    </section>
  );
}
