/** Colours for canvases and SVGs, matched to the CSS tokens in styles.css (obsidian ground, one sage accent, ochre only for "transposed"). */
const chordHue = (pc: number) => (100 + pc * 30) % 360;

export const T = {
  ink: '#ededee',
  ink2: '#b9b9bf',
  muted: '#8a8a91',
  dim: '#5e5e65',
  bg: '#0a0a0b',
  surface: '#141416',
  surface2: '#1c1c1f',
  card: '#121214',
  line: 'rgba(255, 255, 255, 0.10)',
  lineSoft: 'rgba(255, 255, 255, 0.05)',
  sage: '#8da37f',
  sageText: '#a9bd9c',
  ochre: '#d9a054',
  water: '#7a9cc4',
  rose: '#d47a6a',
  /** Ink on a sage or ochre fill. */
  onColour: '#0d120b',
  keyWhite: '#e9e7e2',
  keyWhiteInk: '#2a2a2c',
  keyBlack: '#141416',
  font: '"Geist", system-ui, sans-serif',
  display: '"Space Grotesk", "Geist", system-ui, sans-serif',
  /** Twelve pitch-class tones at one lightness, dark enough for light labels. */
  chords: Array.from({ length: 12 }, (_, pc) => `hsl(${chordHue(pc)} 22% 30%)`),
  chordsActive: Array.from({ length: 12 }, (_, pc) => `hsl(${chordHue(pc)} 30% 42%)`),
} as const;
