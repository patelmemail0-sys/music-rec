/** Lightweight Web Audio synth that plays transcribed notes/chords with a transposition. */
import type { NoteEvent } from './notes';
import type { ChordSegment } from '../theory/chords';
import { chordPitchClasses, NO_CHORD_ROOT } from '../theory/chords';
import { midiToFreq } from '../theory/pitch';
import { getAudioContext } from './decode';

export interface SynthLayers {
  melody?: NoteEvent[];
  bass?: NoteEvent[];
  chords?: ChordSegment[];
}

export interface SynthOptions {
  transpose: number;
  /** Playback speed multiplier (1 = original timing). */
  rate?: number;
  startAt?: number;
  onTime?: (t: number) => void;
  onEnd?: () => void;
}

interface Voice { osc: OscillatorNode; gain: GainNode }

export class NoteSynth {
  private ctx: AudioContext;
  private master: GainNode;
  private timer = 0;
  private raf = 0;
  private scheduled: Voice[] = [];
  private startCtxTime = 0;
  private startSongTime = 0;
  private rate = 1;
  private events: Array<{ t: number; dur: number; midi: number; kind: 'melody' | 'bass' | 'chord' }> = [];
  private cursor = 0;
  private endTime = 0;
  playing = false;

  constructor() {
    this.ctx = getAudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(this.ctx.destination);
  }

  play(layers: SynthLayers, opts: SynthOptions): void {
    this.stop();
    const tr = opts.transpose;
    this.rate = opts.rate ?? 1;
    this.events = [];
    for (const n of layers.melody ?? []) this.events.push({ t: n.start, dur: n.end - n.start, midi: n.midi + tr, kind: 'melody' });
    for (const n of layers.bass ?? []) this.events.push({ t: n.start, dur: n.end - n.start, midi: n.midi + tr, kind: 'bass' });
    for (const c of layers.chords ?? []) {
      if (c.rootPc === NO_CHORD_ROOT) continue;
      for (const pc of chordPitchClasses(c)) {
        // Voice chords around C3–B3.
        const midi = 48 + ((pc - 48) % 12 + 12) % 12 + tr;
        this.events.push({ t: c.start, dur: c.end - c.start, midi, kind: 'chord' });
      }
    }
    this.events.sort((a, b) => a.t - b.t);
    this.endTime = this.events.reduce((m, e) => Math.max(m, e.t + e.dur), 0);
    this.startSongTime = opts.startAt ?? 0;
    this.cursor = this.events.findIndex((e) => e.t + e.dur > this.startSongTime);
    if (this.cursor < 0) this.cursor = this.events.length;
    void this.ctx.resume();
    this.startCtxTime = this.ctx.currentTime + 0.05;
    this.playing = true;
    const schedule = () => {
      const now = this.ctx.currentTime;
      const songNow = this.startSongTime + (now - this.startCtxTime) * this.rate;
      const horizon = songNow + 0.5;
      while (this.cursor < this.events.length && this.events[this.cursor].t < horizon) {
        const e = this.events[this.cursor++];
        const when = this.startCtxTime + (Math.max(e.t, this.startSongTime) - this.startSongTime) / this.rate;
        const dur = Math.max(0.05, (e.t + e.dur - Math.max(e.t, this.startSongTime)) / this.rate);
        this.voice(e.midi, when, dur, e.kind);
      }
      if (songNow > this.endTime + 0.3) { this.stop(); opts.onEnd?.(); }
    };
    schedule();
    this.timer = window.setInterval(schedule, 120);
    const tick = () => {
      if (!this.playing) return;
      const songNow = this.startSongTime + (this.ctx.currentTime - this.startCtxTime) * this.rate;
      opts.onTime?.(songNow);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private voice(midi: number, when: number, dur: number, kind: 'melody' | 'bass' | 'chord'): void {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kind === 'melody' ? 'triangle' : kind === 'bass' ? 'sine' : 'sine';
    osc.frequency.value = midiToFreq(midi);
    const peak = kind === 'melody' ? 0.35 : kind === 'bass' ? 0.3 : 0.08;
    const a = 0.01, r = Math.min(0.15, dur * 0.4);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + a);
    gain.gain.setValueAtTime(peak, Math.max(when + a, when + dur - r));
    gain.gain.linearRampToValueAtTime(0, when + dur);
    osc.connect(gain).connect(this.master);
    osc.start(when);
    osc.stop(when + dur + 0.02);
    const v = { osc, gain };
    this.scheduled.push(v);
    osc.onended = () => { this.scheduled = this.scheduled.filter((x) => x !== v); osc.disconnect(); gain.disconnect(); };
  }

  stop(): void {
    if (!this.playing && this.scheduled.length === 0) return;
    this.playing = false;
    clearInterval(this.timer);
    cancelAnimationFrame(this.raf);
    const now = this.ctx.currentTime;
    for (const v of this.scheduled) {
      try { v.gain.gain.cancelScheduledValues(now); v.gain.gain.setValueAtTime(v.gain.gain.value, now); v.gain.gain.linearRampToValueAtTime(0, now + 0.03); v.osc.stop(now + 0.05); } catch { /* already stopped */ }
    }
    this.scheduled = [];
  }
}
