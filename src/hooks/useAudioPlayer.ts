import { useCallback, useEffect, useRef, useState } from 'react';

export interface Player {
  currentTime: number;
  duration: number;
  playing: boolean;
  rate: number;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (t: number) => void;
  /** Set playback rate; preservePitch=false makes rate act as a pitch shift. */
  setRate: (rate: number, preservePitch: boolean) => void;
}

export function useAudioPlayer(url: string | null): Player {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRateState] = useState(1);
  const rafRef = useRef(0);

  useEffect(() => {
    const a = new Audio();
    a.preload = 'auto';
    a.crossOrigin = 'anonymous';
    audioRef.current = a;
    const onMeta = () => setDuration(Number.isFinite(a.duration) ? a.duration : 0);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => { setPlaying(false); setCurrentTime(a.duration || 0); };
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('durationchange', onMeta);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('ended', onEnded);
    if (url) a.src = url;
    const tick = () => { setCurrentTime(a.currentTime); rafRef.current = requestAnimationFrame(tick); };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafRef.current);
      a.pause();
      a.removeAttribute('src');
      a.load();
      audioRef.current = null;
    };
  }, [url]);

  const play = useCallback(() => { void audioRef.current?.play().catch(() => undefined); }, []);
  const pause = useCallback(() => audioRef.current?.pause(), []);
  const toggle = useCallback(() => { const a = audioRef.current; if (!a) return; if (a.paused) void a.play().catch(() => undefined); else a.pause(); }, []);
  const seek = useCallback((t: number) => { const a = audioRef.current; if (a) { a.currentTime = Math.max(0, Math.min(a.duration || t, t)); setCurrentTime(a.currentTime); } }, []);
  const setRate = useCallback((r: number, preservePitch: boolean) => {
    const a = audioRef.current;
    if (!a) return;
    const el = a as HTMLAudioElement & { preservesPitch?: boolean; mozPreservesPitch?: boolean; webkitPreservesPitch?: boolean };
    el.preservesPitch = preservePitch;
    el.mozPreservesPitch = preservePitch;
    el.webkitPreservesPitch = preservePitch;
    a.playbackRate = Math.max(0.25, Math.min(4, r));
    setRateState(a.playbackRate);
  }, []);

  return { currentTime, duration, playing, rate, play, pause, toggle, seek, setRate };
}
