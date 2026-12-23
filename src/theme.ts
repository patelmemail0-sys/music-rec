/** The modulator-chart world, printed dark, for canvas and SVG drawing (CSS holds the same values as custom properties). */
export const T = {
  ink: '#f1f2f4',
  ink2: '#b4bac4',
  ink3: '#8a919c',
  ground: '#15181d',
  shell: '#1d2127',
  shell2: '#262b33',
  sheet: '#1f242b',
  sheet2: '#2a3038',
  line: 'rgba(241, 242, 244, 0.16)',
  line2: 'rgba(241, 242, 244, 0.3)',
  lineSoft: 'rgba(241, 242, 244, 0.08)',
  /** Fills: white text on them clears 4.5:1. */
  red: '#cf4028',
  blue: '#2f6fd0',
  /** The same two inks as text on the dark surfaces. */
  redText: '#f0714f',
  blueText: '#7fb0f5',
  redTint: '#4a2a26',
  blueTint: '#243a5c',
  onColour: '#ffffff',
  /** The staff and keyboard are printed on paper, whatever the desk colour. */
  paper: '#fbfaf7',
  paperInk: '#1a1a1a',
  keyBlack: '#111317',
  font: '"Libre Franklin", "Noto Music", system-ui, sans-serif',
  display: '"Besley", Georgia, "Times New Roman", serif',
  /** One ink per chord root (C … B), dark enough that light text stays legible on each. */
} as const;
