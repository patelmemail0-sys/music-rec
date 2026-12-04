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

  useEffect(() => () => synthRef.current?.stop(), []);

  // Pitch-shifted preview of the original audio (via playback rate; tempo changes too).
  useEffect(() => {
    player.setRate(shiftOriginal ? Math.pow(2, transpose / 12) : 1, !shiftOriginal);
  }, [shiftOriginal, transpose, player]);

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
      { transpose, startAt: player.currentTime, onEnd: () => setSynthPlaying(false), onTime: (t) => { if (Math.abs(t - player.currentTime) > 0.3) player.seek(t); } },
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

  return (
    <section className="card">
      <div className="card-head">
        <h2>7 · Transpose & visualize</h2>
        <span className="muted">Shift every pitch by the same interval. The notation, chords and keyboard above update live.</span>
      </div>
      <div className="transpose-head">
        <div><div className="muted">Original key</div><div className="key" style={{ color: 'var(--accent)' }}>{keyEst.tonicPc === newKey.tonicPc ? pcName(keyEst.tonicPc, keyEst.preferFlats) + ' ' + keyEst.mode : pcName(keyEst.tonicPc, keyEst.preferFlats) + ' ' + keyEst.mode}</div></div>
        <div className="arrow">→</div>
        <div><div className="muted">Transposed key</div><div className="key" style={{ color: 'var(--amber)' }}>{newKey.name}</div></div>
      </div>
      <div className="slider-row">
        <button className="btn" onClick={() => onTranspose(Math.max(-12, transpose - 1))} aria-label="down one semitone">−1</button>
        <div>
          <input type="range" min={-12} max={12} step={1} value={transpose} onChange={(e) => onTranspose(Number(e.target.value))} aria-label="transposition in semitones" />
          <div className="ticks"><span>−12</span><span>−6</span><span>0</span><span>+6</span><span>+12</span></div>
        </div>
        <button className="btn" onClick={() => onTranspose(Math.min(12, transpose + 1))} aria-label="up one semitone">+1</button>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
        <span className="chip amber">{transpose > 0 ? '+' : ''}{transpose} st · {semitoneIntervalName(transpose)}</span>
        <button className="btn small" onClick={() => onTranspose(0)} disabled={transpose === 0}>Reset</button>
        <button className="btn small" onClick={() => onTranspose(mod(-keyEst.tonicPc + 6, 12) - 6)} title="Move the tonic to C">Tonic → C</button>
        <button className="btn small" onClick={() => onTranspose(mod(9 - keyEst.tonicPc + 6, 12) - 6)} title="Move the tonic to A">Tonic → A</button>
      </div>

      <div className="grid cols-2">
        <div>
          <h3 style={{ marginBottom: 8 }}>Keyboard · <span style={{ color: 'var(--accent)' }}>original</span> vs <span style={{ color: 'var(--amber)' }}>transposed</span> scale tones</h3>
          <Piano lowMidi={48} highMidi={72} original={origSet} transposed={transSet} tonicOriginal={keyEst.tonicPc} tonicTransposed={newKey.tonicPc} preferFlats={newKey.preferFlats} />
          <h3 style={{ margin: '14px 0 8px' }}>Melody range vs voice types</h3>
          {melodyRange ? (
            <div className="ranges">
              {VOICE_RANGES.map(([name, lo, hi]) => (
                <div className="range-row" key={name}>
                  <span className="muted">{name}</span>
                  <div className="track">
                    <div className="band" style={{ left: pct(lo), width: `calc(${pct(hi)} - ${pct(lo)})`, background: 'rgba(78, 106, 138, 0.18)' }} />
                    <div className="band" style={{ left: pct(melodyRange.lo), width: `calc(${pct(melodyRange.hi)} - ${pct(melodyRange.lo)})`, background: 'rgba(92, 107, 84, 0.7)', top: 3, height: 5 }} />
                    <div className="band" style={{ left: pct(melodyRange.lo + transpose), width: `calc(${pct(melodyRange.hi + transpose)} - ${pct(melodyRange.lo + transpose)})`, background: 'rgba(168, 116, 44, 0.85)', top: 10, height: 5 }} />
                  </div>
                </div>
              ))}
              <div className="hint">Melody spans {midiToName(melodyRange.lo, keyEst.preferFlats)}–{midiToName(melodyRange.hi, keyEst.preferFlats)} → {midiToName(melodyRange.lo + transpose, newKey.preferFlats)}–{midiToName(melodyRange.hi + transpose, newKey.preferFlats)} after transposing. Blue bands are typical voice ranges.</div>
            </div>
          ) : <div className="muted">No melody notes detected.</div>}
        </div>
        <div>
          <h3 style={{ marginBottom: 8 }}>Circle of fifths</h3>
          <CircleOfFifths originalTonicPc={keyEst.tonicPc} transposedTonicPc={newKey.tonicPc} mode={keyEst.mode} />
          <h3 style={{ margin: '14px 0 8px' }}>Chords</h3>
          <div className="chord-compare">
            <div><div className="muted" style={{ marginBottom: 6 }}>Original</div><div className="chord-list">{chordLabels(0, ctxOrig).map((c) => <span className="chip accent" key={c}>{c}</span>)}</div></div>
            <div><div className="muted" style={{ marginBottom: 6 }}>Transposed</div><div className="chord-list">{chordLabels(transpose, ctx).map((c) => <span className="chip amber" key={c}>{c}</span>)}</div></div>
          </div>
        </div>
      </div>

      <h3 style={{ margin: '16px 0 8px' }}>Hear it</h3>
      <div className="playback">
        <button className={`btn ${synthPlaying ? 'active' : 'primary'}`} onClick={toggleSynth}>{synthPlaying ? '■ Stop transcription' : '▶ Play transcription (transposed)'}</button>
        <div className="checks">
          <label><input type="checkbox" checked={layers.melody} onChange={(e) => setLayers({ ...layers, melody: e.target.checked })} /> melody</label>
          <label><input type="checkbox" checked={layers.bass} onChange={(e) => setLayers({ ...layers, bass: e.target.checked })} /> bass</label>
          <label><input type="checkbox" checked={layers.chords} onChange={(e) => setLayers({ ...layers, chords: e.target.checked })} /> chords</label>
        </div>
        <label className="checks"><input type="checkbox" checked={shiftOriginal} onChange={(e) => setShiftOriginal(e.target.checked)} /> <span className="muted">pitch-shift the original recording while playing (changes speed too)</span></label>
      </div>
    </section>
  );
}
