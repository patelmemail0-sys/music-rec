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
