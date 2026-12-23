import { useEffect, useMemo, useRef } from 'react';
import type { ChordSegment } from '../theory/chords';
import { chordSuffix, romanNumeral, chordFunction, chordName, NO_CHORD_ROOT } from '../theory/chords';
import type { Mode } from '../theory/key';
import { labelPitchClass, type NotationContext } from '../theory/notation';
import { mod, pcName } from '../theory/pitch';
import { T } from '../theme';

interface Props {
  chords: ChordSegment[];
  duration: number;
  currentTime: number;
  onSeek: (t: number) => void;
  keyEst: { tonicPc: number; mode: Mode; preferFlats: boolean };
  ctx: NotationContext;
  transpose: number;
}

/** The chord timeline: one block per chord, labelled in the notation system, numerals from the key. */
export function ChordTimeline({ chords, duration, currentTime, onSeek, keyEst, ctx, transpose }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
      const c = canvas.getContext('2d')!;
      c.scale(dpr, dpr);
      c.clearRect(0, 0, w, h);
      c.textBaseline = 'middle';
      for (const seg of chords) {
        const x0 = (seg.start / duration) * w, x1 = (seg.end / duration) * w;
        const width = Math.max(1, x1 - x0 - 1);
        const active = currentTime >= seg.start && currentTime < seg.end;
        if (seg.rootPc === NO_CHORD_ROOT) {
          c.fillStyle = T.lineSoft;
          c.fillRect(x0, 8, width, h - 16);
          continue;
        }
        // Function in the world's inks: the playing chord filled red, the tonic edged and named in red, dominant and subdominant in two ink steps, the rest on the sheet.
        const rel = mod(seg.rootPc - keyEst.tonicPc, 12);
        const tonic = rel === 0;
        c.fillStyle = active ? T.red : rel === 7 ? T.line2 : rel === 5 ? T.line : T.sheet2;
        c.fillRect(x0, 8, width, h - 16);
        c.strokeStyle = active || tonic ? T.redText : T.line; c.lineWidth = active ? 2 : 1; c.strokeRect(x0 + 0.5, 8.5, width - 1, h - 17);
        if (width > 26) {
          const label = `${labelPitchClass(mod(seg.rootPc + transpose, 12), ctx)}${chordSuffix(seg.quality)}`;
          const rn = romanNumeral(seg, keyEst.tonicPc, keyEst.mode);
          c.fillStyle = active ? T.onColour : tonic ? T.redText : T.ink;
          c.font = `600 13px ${T.font}`;
          c.fillText(label, x0 + 6, h / 2 - 8, width - 8);
          c.fillStyle = active ? 'rgba(255, 255, 255, 0.8)' : T.ink2;
          c.font = `12px ${T.font}`;
          c.fillText(rn, x0 + 6, h / 2 + 10, width - 8);
        }
      }
      const px = (currentTime / duration) * w;
      c.fillStyle = T.redText;
      c.fillRect(px - 1, 0, 2, h);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [chords, duration, currentTime, keyEst, ctx, transpose]);

  return (
    <canvas ref={ref} className="timeline" aria-label="Chord timeline; click to seek" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onSeek(((e.clientX - r.left) / r.width) * duration); }} />
  );
}

/** What the chords add up to: the most used, their functions in the key, and the names before and after transposing. */
export function ChordSummary({ chords, keyEst, ctx, transpose }: { chords: ChordSegment[]; keyEst: { tonicPc: number; mode: Mode; preferFlats: boolean }; ctx: NotationContext; transpose: number }) {
  const functions = useMemo(() => {
    const total = chords.reduce((a, c) => a + (c.end - c.start), 0) || 1;
    const acc = new Map<string, number>();
    for (const c of chords) {
      if (c.rootPc === NO_CHORD_ROOT) continue;
      const f = chordFunction(c, keyEst.tonicPc, keyEst.mode);
      acc.set(f, (acc.get(f) ?? 0) + (c.end - c.start) / total);
    }
    return [...acc.entries()].sort((a, b) => b[1] - a[1]);
  }, [chords, keyEst]);

  const top = useMemo(() => {
    const acc = new Map<string, number>();
    for (const c of chords) {
      if (c.rootPc === NO_CHORD_ROOT) continue;
      const n = chordName(c, keyEst.preferFlats);
      acc.set(n, (acc.get(n) ?? 0) + (c.end - c.start));
    }
    return [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [chords, keyEst.preferFlats]);

  const labels = (tr: number, c: NotationContext) => {
    const seen = new Set<string>();
    const out: Array<[string, string]> = [];
    for (const seg of chords) {
      if (seg.rootPc === NO_CHORD_ROOT) continue;
      const label = `${labelPitchClass(mod(seg.rootPc + tr, 12), c)}${chordSuffix(seg.quality)}`;
      if (seen.has(label)) continue;
      seen.add(label);
      out.push([label, romanNumeral(seg, keyEst.tonicPc, keyEst.mode)]);
      if (out.length >= 8) break;
    }
    return out;
  };
  const ctxOrig: NotationContext = { ...ctx, tonicPc: keyEst.tonicPc, tonicMidiRef: ctx.tonicMidiRef - transpose, preferFlats: keyEst.preferFlats };
  const changes = chords.filter((c) => c.rootPc !== NO_CHORD_ROOT).length;

  if (changes === 0) return <div className="blank">No chords were detected. A single line without harmony, or a drone, gives no chord changes to show.</div>;

  return (
    <div className="grid-2">
      <div>
        <h3>Most used chords</h3>
        <table className="simple">
          <thead><tr><th>Chord</th><th>Function in {pcName(keyEst.tonicPc, keyEst.preferFlats)} {keyEst.mode}</th><th style={{ textAlign: 'right' }}>Time</th></tr></thead>
          <tbody>
            {top.map(([name, d]) => {
              const seg = chords.find((c) => c.rootPc !== NO_CHORD_ROOT && chordName(c, keyEst.preferFlats) === name)!;
              return <tr key={name}><td><b>{name}</b></td><td className="muted">{romanNumeral(seg, keyEst.tonicPc, keyEst.mode)} · {chordFunction(seg, keyEst.tonicPc, keyEst.mode)}</td><td style={{ textAlign: 'right' }}>{d.toFixed(0)} s</td></tr>;
            })}
          </tbody>
        </table>
        <h3 style={{ margin: '18px 0 10px' }}>Harmonic functions</h3>
        <div className="bars">
          {functions.slice(0, 6).map(([name, share]) => (
            <div className="bar-row" key={name}>
              <span>{name}</span>
              <div className="track"><div style={{ width: `${Math.round(share * 100)}%` }} /></div>
              <span className="v">{Math.round(share * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <h3>Chord names {transpose ? 'before and after transposing' : 'in the chosen system'}</h3>
        <div className="stack">
          <div>
            {transpose !== 0 && <div className="muted" style={{ marginBottom: 6 }}>As recorded</div>}
            <div className="chord-list">{labels(0, ctxOrig).map(([c, rn]) => <span className="chip" key={c}><b>{c}</b><span className="muted">{rn}</span></span>)}</div>
          </div>
          {transpose !== 0 && (
            <div>
              <div className="muted" style={{ marginBottom: 6 }}>Transposed {transpose > 0 ? '+' : ''}{transpose}</div>
              <div className="chord-list">{labels(transpose, ctx).map(([c, rn]) => <span className="chip blue" key={c}><b>{c}</b><span>{rn}</span></span>)}</div>
            </div>
          )}
          <p className="note">{changes} chord changes read from the harmony. Roman numerals follow the key; letter names follow the notation system picked on the ladder.</p>
        </div>
      </div>
    </div>
  );
}
