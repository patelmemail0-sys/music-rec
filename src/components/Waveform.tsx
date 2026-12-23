import { useEffect, useRef } from 'react';
import type { PitchCurve } from '../audio/types';
import { T } from '../theme';

interface Props {
  peaks: Float32Array;
  duration: number;
  currentTime: number;
  onSeek: (t: number) => void;
  curve?: PitchCurve;
  beats?: number[];
}

/** The transport strip's waveform with the tracked melody drawn over it. */
export function Waveform({ peaks, duration, currentTime, onSeek, curve, beats }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
      const ctx = canvas.getContext('2d')!;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      if (beats) {
        ctx.strokeStyle = T.lineSoft;
        ctx.lineWidth = 1;
        for (const b of beats) { const x = Math.round((b / duration) * w) + 0.5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      }
      const n = peaks.length / 2;
      const mid = h / 2;
      ctx.fillStyle = T.line2;
      for (let i = 0; i < n; i++) {
        const x = (i / n) * w;
        const mn = peaks[i * 2], mx = peaks[i * 2 + 1];
        const y1 = mid - mx * mid * 0.95, y2 = mid - mn * mid * 0.95;
        ctx.fillRect(x, y1, Math.max(1, w / n), Math.max(1, y2 - y1));
      }
      // The elapsed part in ink.
      const px = (currentTime / duration) * w;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, px, h); ctx.clip();
      ctx.fillStyle = T.ink;
      for (let i = 0; i < n; i++) {
        const x = (i / n) * w;
        if (x > px) break;
        const mn = peaks[i * 2], mx = peaks[i * 2 + 1];
        const y1 = mid - mx * mid * 0.95, y2 = mid - mn * mid * 0.95;
        ctx.fillRect(x, y1, Math.max(1, w / n), Math.max(1, y2 - y1));
      }
      ctx.restore();
      if (curve && curve.midi.length) {
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i < curve.midi.length; i++) { const v = curve.midi[i]; if (!Number.isNaN(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }
        if (lo < hi) {
          lo -= 2; hi += 2;
          ctx.strokeStyle = T.redText;
          ctx.lineWidth = 1.5;
          let pen = false;
          ctx.beginPath();
          for (let i = 0; i < curve.midi.length; i++) {
            const v = curve.midi[i];
            if (Number.isNaN(v)) { pen = false; continue; }
            const x = (curve.times[i] / duration) * w;
            const y = h - ((v - lo) / (hi - lo)) * (h - 10) - 5;
            if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.fillStyle = T.redText;
      ctx.fillRect(px - 1, 0, 2, h);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [peaks, duration, currentTime, curve, beats]);

  return (
    <canvas
      ref={ref}
      className="wave"
      aria-label="Waveform; click to seek. The red line is the tracked melody."
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onSeek(((e.clientX - rect.left) / rect.width) * duration);
      }}
      title="Click to seek. The red line is the tracked melody pitch."
    />
  );
}
