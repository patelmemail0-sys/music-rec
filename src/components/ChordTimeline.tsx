import { useEffect, useRef } from 'react';
import type { ChordSegment } from '../theory/chords';
import { chordSuffix, romanNumeral, NO_CHORD_ROOT } from '../theory/chords';
import type { Mode } from '../theory/key';
import { labelPitchClass, type NotationContext } from '../theory/notation';
import { mod } from '../theory/pitch';
import { T } from '../theme';

interface Props {
  chords: ChordSegment[];
  duration: number;
  currentTime: number;
  onSeek: (t: number) => void;
  keyEst: { tonicPc: number; mode: Mode };
  ctx: NotationContext;
  transpose: number;
}

const PALETTE = T.chords;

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
      c.font = `12px ${T.font}`;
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
        const color = PALETTE[mod(seg.rootPc + transpose, 12)];
        c.fillStyle = color;
        c.globalAlpha = active ? 1 : 0.45 + seg.confidence * 0.4;
        c.fillRect(x0, 8, width, h - 16);
        c.globalAlpha = 1;
        if (width > 26) {
          const label = `${labelPitchClass(mod(seg.rootPc + transpose, 12), ctx)}${chordSuffix(seg.quality)}`;
          const rn = romanNumeral(seg, keyEst.tonicPc, keyEst.mode);
          c.fillStyle = T.ink;
          c.font = `500 13px ${T.font}`;
          c.fillText(label, x0 + 6, h / 2 - 8, width - 8);
          c.fillStyle = T.muted;
          c.font = `11px ${T.font}`;
          c.fillText(rn, x0 + 6, h / 2 + 10, width - 8);
        }
      }
      const px = (currentTime / duration) * w;
      c.fillStyle = T.ink;
      c.fillRect(px - 1, 0, 2, h);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [chords, duration, currentTime, keyEst, ctx, transpose]);

  return (
    <section className="card">
      <div className="card-head">
        <h2>6 · Chord timeline</h2>
        <span className="muted">Labels follow the notation system, numerals the key. Click to seek.</span>
      </div>
      <canvas ref={ref} className="timeline" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onSeek(((e.clientX - r.left) / r.width) * duration); }} />
    </section>
  );
}
