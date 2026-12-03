/** Quantize note events onto a 16th-note grid and split them into measures. */
import type { NoteEvent } from '../audio/notes';
import type { ChordSegment } from '../theory/chords';
import type { TempoResult } from '../audio/tempo';

export interface GridNote {
  /** Tick within the measure. */
  tick: number;
  ticks: number;
  /** null = rest */
  midi: number | null;
  cents: number;
  tiePrev: boolean;
  tieNext: boolean;
}

export interface Measure {
  index: number;
  startTime: number;
  endTime: number;
  notes: GridNote[];
  chords: Array<{ tick: number; seg: ChordSegment }>;
}

export interface GridOptions {
  beatsPerBar?: number;
  ticksPerBeat?: number;
}

/** VexFlow duration codes for tick counts (16 ticks = whole note). */
export const TICK_DURATION: Record<number, string> = { 16: 'w', 8: 'h', 4: 'q', 2: '8', 1: '16' };

/** Greedy decomposition of a tick count into renderable undotted pieces. */
export function splitTicks(ticks: number): number[] {
  const out: number[] = [];
  let rem = ticks;
  for (const t of [16, 8, 4, 2, 1]) while (rem >= t) { out.push(t); rem -= t; }
  return out;
}

export function buildMeasures(notes: NoteEvent[], chords: ChordSegment[], tempo: TempoResult, duration: number, opts: GridOptions = {}): Measure[] {
  const beatsPerBar = opts.beatsPerBar ?? 4;
  const tpb = opts.ticksPerBeat ?? 4;
  const tpm = beatsPerBar * tpb;
  const period = tempo.beatPeriod > 0 ? tempo.beatPeriod : 0.5;
  const beats = tempo.beats.length >= 2 ? tempo.beats : [0, period];
  const first = beats[0];
  const tickDur = period / tpb;
  // Map a time onto the tracked beat grid: locate the surrounding beats and interpolate ticks.
  const tickOf = (t: number): number => {
    if (t <= beats[0]) return Math.round((t - beats[0]) / tickDur);
    let lo = 0, hi = beats.length - 1;
    if (t >= beats[hi]) return hi * tpb + Math.round((t - beats[hi]) / tickDur);
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (beats[mid] <= t) lo = mid; else hi = mid; }
    const span = beats[hi] - beats[lo];
    return lo * tpb + Math.round(((t - beats[lo]) / (span > 0 ? span : period)) * tpb);
  };
  const totalTicks = Math.max(tpm, Math.ceil((duration - first) / tickDur));
  const nMeasures = Math.ceil(totalTicks / tpm);

  // Monophonic sequence without overlaps, rests filling gaps.
  const seq: Array<{ tick: number; ticks: number; midi: number | null; cents: number }> = [];
  let cursor = 0;
  const sorted = [...notes].sort((a, b) => a.start - b.start);
  for (const n of sorted) {
    const s = Math.max(cursor, Math.max(0, tickOf(n.start)));
    const e = Math.max(s + 1, tickOf(n.end));
    if (s >= nMeasures * tpm) break;
    if (s > cursor) seq.push({ tick: cursor, ticks: s - cursor, midi: null, cents: 0 });
    seq.push({ tick: s, ticks: Math.min(e, nMeasures * tpm) - s, midi: n.midi, cents: n.cents });
    cursor = Math.min(e, nMeasures * tpm);
  }
  if (cursor < nMeasures * tpm) seq.push({ tick: cursor, ticks: nMeasures * tpm - cursor, midi: null, cents: 0 });

  const timeOfBeat = (b: number) => (b < beats.length ? beats[b] : beats[beats.length - 1] + (b - beats.length + 1) * period);
  const measures: Measure[] = Array.from({ length: nMeasures }, (_, i) => ({
    index: i,
    startTime: timeOfBeat(i * beatsPerBar),
    endTime: timeOfBeat((i + 1) * beatsPerBar),
    notes: [],
    chords: [],
  }));

  for (const item of seq) {
    let tick = item.tick, rem = item.ticks, prevTied = false;
    while (rem > 0) {
      const m = Math.floor(tick / tpm);
      if (m >= nMeasures) break;
      const rel = tick - m * tpm;
      const take = Math.min(rem, tpm - rel);
      const continues = rem - take > 0 && item.midi !== null;
      measures[m].notes.push({ tick: rel, ticks: take, midi: item.midi, cents: item.cents, tiePrev: prevTied, tieNext: continues });
      prevTied = continues;
      tick += take; rem -= take;
    }
  }

  for (const seg of chords) {
    const t = Math.max(0, tickOf(seg.start));
    const m = Math.floor(t / tpm);
    if (m >= nMeasures) continue;
    measures[m].chords.push({ tick: t - m * tpm, seg });
  }
  // Carry the sounding chord into measures that have none at their start.
  let last: ChordSegment | null = null;
  for (const m of measures) {
    if (m.chords.length === 0 || m.chords[0].tick > 0) {
      if (last) m.chords.unshift({ tick: 0, seg: last });
    }
    if (m.chords.length) last = m.chords[m.chords.length - 1].seg;
  }
  return measures;
}

/** Trim silent leading/trailing measures (all rests, no chords). */
export function trimEmptyMeasures(measures: Measure[]): Measure[] {
  const isEmpty = (m: Measure) => m.notes.every((n) => n.midi === null);
  let s = 0, e = measures.length;
  while (s < e && isEmpty(measures[s])) s++;
  while (e > s && isEmpty(measures[e - 1])) e--;
  return measures.slice(s, e);
}
