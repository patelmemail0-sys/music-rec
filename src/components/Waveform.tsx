import { useEffect, useRef, type PointerEvent, type KeyboardEvent } from 'react';
import type { PitchCurve } from '../audio/types';
import type { Player } from '../hooks/useAudioPlayer';
import { T } from '../theme';

interface Props {
  peaks: Float32Array;
  duration: number;
  player: Player;
  curve?: PitchCurve;
  beats?: number[];
}

/** The waveform is painted once per data change; the playhead is a DOM line moved by transform on every frame. */
export function Waveform({ peaks, duration, player, curve, beats }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const widthRef = useRef(0);
  const { subscribe, getTime, seek } = player;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
      const ctx = canvas.getContext('2d')!;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      if (beats) {
        ctx.strokeStyle = T.lineSoft;
        ctx.lineWidth = 1;
        for (const b of beats) { const x = Math.round((b / duration) * w) + 0.5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      }
      const mid = h / 2;
      ctx.fillStyle = T.lineSoft;
      ctx.fillRect(0, Math.round(mid), w, 1);
      const n = peaks.length / 2;
      ctx.fillStyle = 'rgba(122, 156, 196, 0.55)';
      const bw = Math.max(1, w / n);
      for (let i = 0; i < n; i++) {
        const x = (i / n) * w;
        const mn = peaks[i * 2], mx = peaks[i * 2 + 1];
        const y1 = mid - mx * mid * 0.92, y2 = mid - mn * mid * 0.92;
        ctx.fillRect(x, y1, bw, Math.max(1, y2 - y1));
      }
      if (curve && curve.midi.length) {
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i < curve.midi.length; i++) { const v = curve.midi[i]; if (!Number.isNaN(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }
        if (lo < hi) {
          lo -= 2; hi += 2;
          ctx.strokeStyle = T.sage;
          ctx.lineWidth = 1.6;
          ctx.lineJoin = 'round';
          let pen = false;
          ctx.beginPath();
          for (let i = 0; i < curve.midi.length; i++) {
            const v = curve.midi[i];
            if (Number.isNaN(v)) { pen = false; continue; }
            const x = (curve.times[i] / duration) * w;
            const y = h - ((v - lo) / (hi - lo)) * (h - 12) - 6;
            if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [peaks, duration, curve, beats]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const paint = (t: number) => {
      const head = headRef.current;
      if (!head) return;
      const w = widthRef.current;
      const x = duration > 0 ? Math.max(0, Math.min(w, (t / duration) * w)) : 0;
      head.style.transform = `translateX(${x}px)`;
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
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); seek(getTime() + 5); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(getTime() - 5); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); player.toggle(); }
  };

  return (
    <div
      className="wave-wrap"
      ref={wrapRef}
      role="slider"
      tabIndex={0}
      aria-label="Playback position"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(player.currentTime)}
      aria-valuetext={`${Math.round(player.currentTime)} seconds`}
      title="Drag to seek. The green line is the tracked melody pitch."
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seekAt(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seekAt(e); }}
      onKeyDown={onKey}
    >
      <canvas ref={canvasRef} className="wave" />
      <div className="playhead" ref={headRef} />
    </div>
  );
}
