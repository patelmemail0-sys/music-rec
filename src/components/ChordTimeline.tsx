import { useEffect, useRef } from 'react';
import type { ChordSegment } from '../theory/chords';
import { chordSuffix, romanNumeral, NO_CHORD_ROOT } from '../theory/chords';
import type { Mode } from '../theory/key';
import { labelPitchClass, type NotationContext } from '../theory/notation';
import { mod } from '../theory/pitch';

interface Props {
  chords: ChordSegment[];
  duration: number;
  currentTime: number;
  onSeek: (t: number) => void;
  keyEst: { tonicPc: number; mode: Mode };
  ctx: NotationContext;
  transpose: number;
}

const PALETTE = ['#7cf0c8', '#8ab4ff', '#f5c26b', '#ff8aa1', '#c69cff', '#7fd8ff', '#b4f07c', '#ffb36b', '#ff9ad5', '#9cffd9', '#d6c3ff', '#ffe08a'];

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
      c.font = '12px system-ui, sans-serif';
      c.textBaseline = 'middle';
      for (const seg of chords) {
        const x0 = (seg.start / duration) * w, x1 = (seg.end / duration) * w;
        const width = Math.max(1, x1 - x0 - 1);
        const active = currentTime >= seg.start && currentTime < seg.end;
        if (seg.rootPc === NO_CHORD_ROOT) {
          c.fillStyle = 'rgba(255,255,255,0.04)';
          c.fillRect(x0, 8, width, h - 16);
          continue;
        }
        const color = PALETTE[mod(seg.rootPc + transpose, 12)];
        c.fillStyle = color;
        c.globalAlpha = active ? 0.95 : 0.35 + seg.confidence * 0.35;
        c.fillRect(x0, 8, width, h - 16);
        c.globalAlpha = 1;
        if (width > 26) {
          const label = `${labelPitchClass(mod(seg.rootPc + transpose, 12), ctx)}${chordSuffix(seg.quality)}`;
          const rn = romanNumeral(seg, keyEst.tonicPc, keyEst.mode);
          c.fillStyle = active ? '#0b0e14' : '#0b0e14';
          c.font = 'bold 13px system-ui, sans-serif';
          c.fillText(label, x0 + 6, h / 2 - 8, width - 8);
          c.font = '11px system-ui, sans-serif';
          c.fillText(rn, x0 + 6, h / 2 + 10, width - 8);
        }
      }
      const px = (currentTime / duration) * w;
      c.fillStyle = '#ffffff';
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
        <span className="muted">Chord labels follow the selected notation system · roman numerals relative to the key · click to seek</span>
      </div>
      <canvas ref={ref} className="timeline" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onSeek(((e.clientX - r.left) / r.width) * duration); }} />
    </section>
  );
}
