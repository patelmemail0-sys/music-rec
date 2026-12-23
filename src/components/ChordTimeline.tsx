import { useEffect, useRef, type PointerEvent } from 'react';
import type { ChordSegment } from '../theory/chords';
import { chordSuffix, romanNumeral, NO_CHORD_ROOT } from '../theory/chords';
import type { Mode } from '../theory/key';
import { labelPitchClass, type NotationContext } from '../theory/notation';
import { mod } from '../theory/pitch';
import type { Player } from '../hooks/useAudioPlayer';
import { T } from '../theme';

interface Props {
  chords: ChordSegment[];
  duration: number;
  player: Player;
  keyEst: { tonicPc: number; mode: Mode };
  ctx: NotationContext;
  transpose: number;
}

function block(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y); c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr); c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h); c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr); c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
  c.fill();
}

export function ChordTimeline({ chords, duration, player, keyEst, ctx, transpose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const widthRef = useRef(0);
  const { subscribe, getTime, seek, currentTime } = player;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
      const c = canvas.getContext('2d')!;
      c.scale(dpr, dpr);
      c.clearRect(0, 0, w, h);
      c.textBaseline = 'middle';
      for (const seg of chords) {
        const x0 = (seg.start / duration) * w, x1 = (seg.end / duration) * w;
        const width = Math.max(1, x1 - x0 - 2);
        const active = currentTime >= seg.start && currentTime < seg.end;
        if (seg.rootPc === NO_CHORD_ROOT) {
          c.fillStyle = T.lineSoft;
          block(c, x0 + 1, 10, width, h - 20, 5);
          continue;
        }
        const pc = mod(seg.rootPc + transpose, 12);
        c.fillStyle = active ? T.chordsActive[pc] : T.chords[pc];
        c.globalAlpha = active ? 1 : 0.55 + seg.confidence * 0.45;
        block(c, x0 + 1, 10, width, h - 20, 6);
        c.globalAlpha = 1;
        if (width > 28) {
          const label = `${labelPitchClass(pc, ctx)}${chordSuffix(seg.quality)}`;
          const rn = romanNumeral(seg, keyEst.tonicPc, keyEst.mode);
          c.fillStyle = T.ink;
          c.font = `500 13px ${T.font}`;
          c.fillText(label, x0 + 8, h / 2 - 8, width - 12);
          c.fillStyle = active ? T.ink2 : T.muted;
          c.font = `11px ${T.font}`;
          c.fillText(rn, x0 + 8, h / 2 + 10, width - 12);
        }
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [chords, duration, currentTime, keyEst, ctx, transpose]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const paint = (t: number) => {
      const head = headRef.current;
      if (!head) return;
      const w = widthRef.current;
      head.style.transform = `translateX(${duration > 0 ? Math.max(0, Math.min(w, (t / duration) * w)) : 0}px)`;
    };
    const ro = new ResizeObserver(() => { widthRef.current = wrap.clientWidth; paint(getTime()); });
    ro.observe(wrap);
    widthRef.current = wrap.clientWidth;
    paint(getTime());
    const off = subscribe(paint);
    return () => { ro.disconnect(); off(); };
  }, [subscribe, getTime, duration]);

  const seekAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duration);
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Chord timeline</h2>
        <span className="sub">Labels follow the notation system, numerals the key. Drag to seek.</span>
      </div>
      <div
        className="timeline-wrap"
        ref={wrapRef}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seekAt(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seekAt(e); }}
      >
        <canvas ref={canvasRef} className="timeline" role="img" aria-label="Chord segments across the recording" />
        <div className="playhead" ref={headRef} />
      </div>
    </section>
  );
}
