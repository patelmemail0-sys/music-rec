import type { KeyEstimate } from '../theory/key';
import type { ChordSegment } from '../theory/chords';
import type { NoteEvent } from './notes';
import type { TempoResult } from './tempo';
import type { AvgSpectrum, SpectralPeak } from './harmonics';
import type { TraditionFeatures } from './features';

export interface PitchCurve {
  times: Float32Array;
  midi: Float32Array;
}

export interface AnalysisResult {
  duration: number;
  sampleRate: number;
  tuningOffsetCents: number;
  a4Hz: number;
  chroma12: number[];
  chroma24: number[];
  chromagram: { frames: number; hop: number; sampleRate: number; data: Float32Array };
  keys: KeyEstimate[];
  chords: ChordSegment[];
  melody: NoteEvent[];
  bass: NoteEvent[];
  melodyCurve: PitchCurve;
  /** The lead voice with any drone taken out first: what the raga is read from. */
  leadCurve: PitchCurve;
  /** How well a tanpura on each pitch class explains the steady sound, see tanpuraSa(). */
  tanpura: number[];
  tempo: TempoResult;
  spectrum: AvgSpectrum;
  spectralPeaks: SpectralPeak[];
  features: TraditionFeatures;
  waveform: Float32Array;
  rmsDb: number;
}

export type WorkerRequest = { type: 'analyze'; samples: Float32Array; sampleRate: number };
export type WorkerResponse =
  | { type: 'progress'; progress: number; stage: string }
  | { type: 'result'; result: AnalysisResult }
  | { type: 'error'; message: string };
