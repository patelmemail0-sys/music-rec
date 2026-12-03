/** Turn a fractional-MIDI pitch track into discrete note events. */
import type { PitchTrack } from './pitch';
import { median, medianFilter } from './filters';

export interface NoteEvent {
  start: number;
  end: number;
  /** Nearest 12-TET MIDI note. */
  midi: number;
  /** Median deviation from that note in cents (−50..50). */
  cents: number;
  confidence: number;
}

export interface NoteOptions {
  /** Seconds. */
  minDuration?: number;
  /** Semitones of deviation that starts a new note. */
  splitThreshold?: number;
  /** Frames of silence that end a note. */
  gapFrames?: number;
  medianWidth?: number;
}

export function segmentNotes(track: PitchTrack, opts: NoteOptions = {}): NoteEvent[] {
  const minDur = opts.minDuration ?? 0.07;
  const split = opts.splitThreshold ?? 0.6;
  const gapFrames = opts.gapFrames ?? 2;
  const midi = medianFilter(track.midi, opts.medianWidth ?? 5);
  const times = track.times;
  const n = midi.length;
  const frameDur = n > 1 ? times[1] - times[0] : 0.023;
  const notes: NoteEvent[] = [];

  let cur: number[] = [];
  let curConf: number[] = [];
  let curStart = 0;
  let lastVoicedIdx = -1;
  let gap = 0;

  const flush = (endTime: number) => {
    if (cur.length === 0) return;
    const med = median(cur);
    const rounded = Math.round(med);
    const dur = endTime - curStart;
    if (dur >= minDur) {
      notes.push({
        start: curStart,
        end: endTime,
        midi: rounded,
        cents: Math.max(-50, Math.min(50, (med - rounded) * 100)),
        confidence: curConf.reduce((a, b) => a + b, 0) / curConf.length,
      });
    }
    cur = []; curConf = [];
  };

  for (let i = 0; i < n; i++) {
    const v = midi[i];
    if (Number.isNaN(v)) {
      gap++;
      if (cur.length && gap >= gapFrames) flush(times[lastVoicedIdx] + frameDur / 2);
      continue;
    }
    gap = 0;
    if (cur.length === 0) {
      curStart = times[i] - frameDur / 2;
    } else {
      // Compare against recent median to tolerate vibrato but catch real moves.
      const recent = median(cur.slice(-6));
      if (Math.abs(v - recent) > split) {
        // Require the move to persist for the next frame too (avoid blips).
        const nxt = i + 1 < n ? midi[i + 1] : NaN;
        if (Number.isNaN(nxt) || Math.abs(nxt - recent) > split) {
          flush(times[i] - frameDur / 2);
          curStart = times[i] - frameDur / 2;
        } else {
          continue; // single-frame glitch: skip
        }
      }
    }
    cur.push(v); curConf.push(track.confidence[i]);
    lastVoicedIdx = i;
  }
  if (cur.length && lastVoicedIdx >= 0) flush(times[lastVoicedIdx] + frameDur / 2);

  // Merge adjacent identical notes separated by tiny gaps.
  const merged: NoteEvent[] = [];
  for (const nt of notes) {
    const prev = merged[merged.length - 1];
    if (prev && prev.midi === nt.midi && nt.start - prev.end < 0.04) {
      prev.end = nt.end;
      prev.confidence = (prev.confidence + nt.confidence) / 2;
    } else merged.push({ ...nt });
  }
  return merged;
}

/** Pitch-class histogram (12 bins) weighted by note duration. */
export function noteHistogram(notes: NoteEvent[]): number[] {
  const h = new Array<number>(12).fill(0);
  for (const n of notes) h[((n.midi % 12) + 12) % 12] += n.end - n.start;
  return h;
}

/** Fraction of voiced frames sitting between semitones — a proxy for glides/ornaments. */
export function glideIndex(track: PitchTrack): number {
  let voiced = 0, between = 0;
  for (let i = 0; i < track.midi.length; i++) {
    const v = track.midi[i];
    if (Number.isNaN(v)) continue;
    voiced++;
    const frac = Math.abs(v - Math.round(v));
    if (frac > 0.3) between++;
  }
  return voiced ? between / voiced : 0;
}
