/** With less than this to listen to, no raga is named and the rest is called a rough guess. */
export const MIN_SAMPLE_SECONDS = 60;

export interface AudioSource {
  kind: 'file' | 'recording' | 'search';
  name: string;
  subtitle?: string;
  blob: Blob;
  /** Object URL or remote URL for playback. */
  url: string;
  artworkUrl?: string;
}

export type Layer = 'melody' | 'bass' | 'chords';
