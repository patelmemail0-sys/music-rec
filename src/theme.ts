/** Colours for canvases and SVGs, matched to the CSS tokens in styles.css (three stones: a warm stone ground, sage, ochre). */
export const T = {
  ink: '#333231',
  muted: '#625f5b',
  bg: '#eeecea',
  surface: '#e4e1dd',
  surface2: '#dcd8d3',
  card: '#f7f5f2',
  line: 'rgba(51, 50, 49, 0.16)',
  lineSoft: 'rgba(51, 50, 49, 0.08)',
  sage: '#5c6b54',
  ochre: '#a8742c',
  water: '#4e6a8a',
  rose: '#a3553f',
  onColour: '#ffffff',
  font: '"Geist", system-ui, sans-serif',
  /** Twelve pitch-class tints, light enough for ink labels on top. */
  chords: ['#b9c7b0', '#e0c08a', '#b4c6d6', '#d2b6c9', '#e2b3a4', '#a9cfcc', '#e3d59a', '#c0c2de', '#d3c3a6', '#aebda6', '#d9b8c3', '#bcd0b6'],
} as const;
