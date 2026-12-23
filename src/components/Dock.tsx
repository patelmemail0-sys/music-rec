import { useEffect, useRef, type PointerEvent } from 'react';
import type { Player } from '../hooks/useAudioPlayer';
import type { AudioSource } from '../types';
import { Icon } from './Icon';
import { fmtTime } from '../utils/time';

interface Props {
  player: Player;
  source: AudioSource | null;
  duration: number;
  keyName?: string;
  bpm?: number;
  transpose: number;
  shifted?: boolean;
}

/** The pinned player: slides up once a recording is loaded, and tracks playback without re-rendering. */
export function Dock({ player, source, duration, keyName, bpm, transpose, shifted = false }: Props) {
  const scrubRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const widthRef = useRef(0);
  const { subscribe, getTime, seek, toggle, playing } = player;

  useEffect(() => {
    const scrub = scrubRef.current;
    if (!scrub) return;
    const paint = (t: number) => {
      const frac = duration > 0 ? Math.max(0, Math.min(1, t / duration)) : 0;
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${frac})`;
      if (headRef.current) headRef.current.style.transform = `translateX(${frac * widthRef.current}px)`;
      const s = fmtTime(t);
      if (timeRef.current && timeRef.current.textContent !== s) timeRef.current.textContent = s;
    };
    const ro = new ResizeObserver(() => { widthRef.current = scrub.clientWidth; paint(getTime()); });
    ro.observe(scrub);
    widthRef.current = scrub.clientWidth;
    paint(getTime());
    const off = subscribe(paint);
    return () => { ro.disconnect(); off(); };
  }, [subscribe, getTime, duration]);

  const seekAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duration);
  };
  const show = !!source;

  return (
    <div className={`dock ${show ? 'show' : ''}`} inert={!show} aria-label="Player" role="region">
      <button className="dock-play" onClick={toggle} disabled={!duration} aria-label={playing ? 'Pause' : 'Play'}>
        <Icon name={playing ? 'pause' : 'play'} size={18} />
      </button>
      <div className="dock-body">
        <div className="dock-title">{source?.name ?? ''}</div>
        <div
          className="dock-scrub"
          ref={scrubRef}
          role="slider"
          tabIndex={0}
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(player.currentTime)}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seekAt(e); }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seekAt(e); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); seek(getTime() + 5); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(getTime() - 5); }
          }}
        >
          <div className="dock-scrub-fill" ref={fillRef} />
          <div className="dock-scrub-head" ref={headRef} />
        </div>
      </div>
      <div className="dock-time"><span ref={timeRef}>0:00</span><span className="dim"> / {fmtTime(duration)}</span></div>
      {keyName && (
        <>
          <div className="dock-sep" aria-hidden="true" />
          <div className="dock-meta">
            <span className="dock-key">{keyName}</span>
            {bpm ? <span className="dim">{bpm} BPM</span> : null}
          </div>
        </>
      )}
      {transpose !== 0 && <span className="chip warm">{transpose > 0 ? '+' : ''}{transpose} st{shifted ? ' · audio shifted' : ''}</span>}
    </div>
  );
}
