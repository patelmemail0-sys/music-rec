import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface Player {
  /** Playback position for React, updated about eight times a second. Use `subscribe` for every frame. */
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
  /** The exact position right now, without a render. */
  getTime: () => number;
  /** Called on every frame the position changes; returns the unsubscribe. Write to the DOM directly in it. */
  subscribe: (fn: (t: number) => void) => () => void;
}

type Listener = (t: number) => void;
const STATE_INTERVAL_MS = 125;

export function useAudioPlayer(url: string | null): Player {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timeRef = useRef(0);
  const listeners = useRef(new Set<Listener>());
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRateState] = useState(1);
  const rafRef = useRef(0);

  const notify = useCallback((t: number) => {
    timeRef.current = t;
    for (const fn of listeners.current) fn(t);
  }, []);

  useEffect(() => {
    const a = new Audio();
    a.preload = 'auto';
    a.crossOrigin = 'anonymous';
    audioRef.current = a;
    const onMeta = () => setDuration(Number.isFinite(a.duration) ? a.duration : 0);
    const onPlay = () => setPlaying(true);
    const onPause = () => { setPlaying(false); setCurrentTime(a.currentTime); };
    const onEnded = () => { setPlaying(false); notify(a.duration || 0); setCurrentTime(a.duration || 0); };
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('durationchange', onMeta);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('ended', onEnded);
    if (url) a.src = url;
    notify(0);
    setCurrentTime(0);
    setDuration(0);
    let last = -1, lastState = 0;
    const tick = (now: number) => {
      const t = a.currentTime;
      if (t !== last) {
        last = t;
        notify(t);
        if (now - lastState > STATE_INTERVAL_MS || a.paused) { lastState = now; setCurrentTime(t); }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafRef.current);
      a.pause();
      a.removeAttribute('src');
      a.load();
      audioRef.current = null;
    };
  }, [url, notify]);

  const play = useCallback(() => { void audioRef.current?.play().catch(() => undefined); }, []);
  const pause = useCallback(() => audioRef.current?.pause(), []);
  const toggle = useCallback(() => { const a = audioRef.current; if (!a) return; if (a.paused) void a.play().catch(() => undefined); else a.pause(); }, []);
  const seek = useCallback((t: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.max(0, Math.min(a.duration || t, t));
    notify(a.currentTime);
    setCurrentTime(a.currentTime);
  }, [notify]);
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
  const getTime = useCallback(() => timeRef.current, []);
  const subscribe = useCallback((fn: Listener) => {
    listeners.current.add(fn);
    return () => { listeners.current.delete(fn); };
  }, []);

  return useMemo(
    () => ({ currentTime, duration, playing, rate, play, pause, toggle, seek, setRate, getTime, subscribe }),
    [currentTime, duration, playing, rate, play, pause, toggle, seek, setRate, getTime, subscribe],
  );
}
