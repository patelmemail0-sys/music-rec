---
name: Music Rec
description: "The modulator chart, printed dark: a recording written out in the notation you read, the keynote in printer's red."
colors:
  ground: "#15181d"
  shell: "#1d2127"
  shell-2: "#262b33"
  sheet: "#1f242b"
  sheet-2: "#2a3038"
  ink: "#f1f2f4"
  ink-2: "#b4bac4"
  ink-3: "#8a919c"
  rule: "rgba(241, 242, 244, 0.16)"
  rule-2: "rgba(241, 242, 244, 0.3)"
  rule-soft: "rgba(241, 242, 244, 0.08)"
  red: "#cf4028"
  red-deep: "#b8361f"
  red-text: "#f0714f"
  red-tint: "#4a2a26"
  blue: "#2f6fd0"
  blue-text: "#7fb0f5"
  blue-tint: "#243a5c"
  on-colour: "#ffffff"
  paper: "#fbfaf7"
  paper-ink: "#1a1a1a"
  key-black: "#111317"
typography:
  display:
    fontFamily: 'Besley, Georgia, "Times New Roman", serif'
    fontSize: "clamp(2rem, 1.2rem + 3vw, 3.25rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  headline:
    fontFamily: 'Besley, Georgia, "Times New Roman", serif'
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  title:
    fontFamily: 'Besley, Georgia, "Times New Roman", serif'
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.005em"
  title-sm:
    fontFamily: 'Besley, Georgia, "Times New Roman", serif'
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.005em"
  heading:
    fontFamily: '"Libre Franklin", "Noto Music", system-ui, sans-serif'
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.2
  body:
    fontFamily: '"Libre Franklin", "Noto Music", system-ui, sans-serif'
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tabular-nums"
  label:
    fontFamily: '"Libre Franklin", "Noto Music", system-ui, sans-serif'
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.5
  caption:
    fontFamily: '"Libre Franklin", "Noto Music", system-ui, sans-serif'
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.3
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  r: "2px"
  track: "3px"
  hair: "1px"
  round: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  rung: "28px"
  section: "72px"
components:
  button:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.r}"
    padding: "0 12px"
    height: "34px"
  button-hover:
    backgroundColor: "{colors.sheet-2}"
  button-active:
    backgroundColor: "{colors.shell-2}"
  button-primary:
    backgroundColor: "{colors.red}"
    textColor: "{colors.on-colour}"
  button-primary-hover:
    backgroundColor: "{colors.red-deep}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
  button-toggled:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
  button-small:
    padding: "0 10px"
    height: "28px"
  segmented:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.r}"
    padding: "0 12px"
    height: "32px"
  segmented-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
  chip:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.r}"
    padding: "0 9px"
    height: "24px"
  chip-red:
    backgroundColor: "{colors.red}"
    textColor: "{colors.on-colour}"
  chip-blue:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.on-colour}"
  chip-plain:
    backgroundColor: "{colors.sheet-2}"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.r}"
    padding: "0 10px"
    height: "34px"
  tab:
    textColor: "{colors.ink-2}"
    padding: "10px 14px"
  tab-selected:
    textColor: "{colors.ink}"
  panel:
    backgroundColor: "{colors.shell}"
    rounded: "{rounded.r}"
    padding: "18px 20px 20px"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.r}"
    padding: "20px 28px 28px"
  paper:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.r}"
    padding: "10px"
  dropzone:
    backgroundColor: "{colors.sheet-2}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.r}"
    padding: "44px 28px"
  dropzone-hover:
    backgroundColor: "{colors.red-tint}"
    textColor: "{colors.ink}"
  rung-label:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    padding: "0 4px"
    height: "28px"
  rung-tonic:
    backgroundColor: "{colors.red}"
    textColor: "{colors.on-colour}"
    padding: "0 6px"
  rung-now:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-ink}"
  grid-cell:
    backgroundColor: "{colors.sheet-2}"
    textColor: "{colors.ink}"
    padding: "7px 2px 8px"
  grid-cell-now:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-ink}"
  error:
    backgroundColor: "{colors.red}"
    textColor: "{colors.on-colour}"
    rounded: "{rounded.r}"
    padding: "10px 14px"
  notice:
    backgroundColor: "{colors.sheet-2}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.r}"
    padding: "10px 14px"
---

# Design System: Music Rec

## Overview
**Creative North Star: "The Modulator Chart, Printed Dark"**

Music Rec is Curwen's tonic sol-fa modulator printed as a dark chart. A ladder of pitches runs from the keynote to its octave with every tradition's names side by side on each rung; the keynote is set in printer's red; the music itself is written out on a white sheet beside it. The chart lies on a dark grey desk, its bars and rail panels in a dark shell, its working sheet one shade lighter, all of it in light ink. The user chose this dark printing over a buff-and-manila card on 2026-12-23; the two stylesheets (src/styles.css and scripts/landing/page.css) carry the same tokens, and src/theme.ts repeats them for canvas and SVG drawing.

It is print, not glass. Surfaces are tonal steps separated by hairline rules; one lift shadow sits under the sheet and nothing else floats; there are no blended gradients, no illustration and no icons beyond the transport's play and pause marks, because the window itself is the picture. Colour is ink with a job: red means the keynote, the one thing to press and the playhead's pointer, blue means the music has been moved, and on the dark surfaces the note sounding now is lit by inverting the page rather than by a colour. The staff and the keyboard are printed on paper whatever the desk, so notation always reads the way it does on a page.

The world refuses the audio tool's default of a waveform header over a grid of stat tiles, the SaaS dashboard of identical cards, the hero-and-feature-grid landing, and any screen that is dense before the music is visible. Notation leads once a recording is read; key, chords and tempo sit beside it; spectra and heuristics wait behind the Details tab.

**Key Characteristics:**
- Dark desk, lighter sheet, light ink: tonal steps, hairlines between them, one shadow.
- One red for the keynote, the primary action and the playhead; blue only for the transposed state; inverted ink for the note playing now on the dark, red for it on paper.
- Besley where music is named, Libre Franklin for everything else, Noto Music for accidentals, all self-hosted.
- The staff and keyboard printed on white paper whatever the desk.
- 2px corners, hairline rules, no blended gradients, no illustration.
- Tabular numerals throughout so BPM, times and percentages align.

## Colors
Charcoal desk and shell, a slate sheet, near-white ink, two inks with jobs (a printer's red and a transposition blue) and a sheet of warm white paper.

### Primary
- **Printer's Red** (#cf4028): fill for the keynote rungs, the primary button, the selected tab's 2px underline, the brand mark, progress and meter fills, the accented bar in a bar chart, the slider thumb; and the pointer's two fills, the chord block under the playhead on the timeline and the note under the playhead on the staff. White text on it clears 4.5:1.
- **Red, Pressed** (#b8361f): the primary button's hover, and the tonic rung's text when it is also the note playing.
- **Red Ink** (#f0714f): red as text and thin line on the dark surfaces: the playhead, the tracked melody line, the tonic chord's outline and label on the timeline, focus outlines, the selected scale match, quarter-tone marks, the recorded melody's range band.
- **Red Tint** (#4a2a26): the dropzone while a file is held over it, and the 3px focus ring on inputs.

### Secondary
- **Transposition Blue** (#2f6fd0): fill only for the transposed state: transposed chord chips, the transposed scale's keys on the keyboard and its disc on the circle of fifths.
- **Blue Ink** (#7fb0f5): the same state as text and line: the transposed key name, the interval readout, the strike through the old key, the dashed arrow on the circle, the transposed melody's range band.
- **Blue Tint** (#243a5c): text selection only.

### Neutral
- **Desk** (#15181d): the page background behind everything; also the text colour on a toggled (ink-filled) button.
- **Shell** (#1d2127): the top bar, the rail panels, the backing of every rung label, the landing's statement band.
- **Shell, Raised** (#262b33): a pressed button, the circle of fifths' outer disc, the landing button's hover.
- **Sheet** (#1f242b): the working sheet, default buttons, chips, inputs, result rows.
- **Sheet, Inset** (#2a3038): insets cut into the sheet: the dropzone, the letter grid, the chord timeline, tracks, notices, plain chips, button hover.
- **Ink** (#f1f2f4): primary text; the elapsed part of the waveform; the fill of the note playing now and of a toggled control.
- **Ink, Second** (#b4bac4): secondary text, labels, inactive tabs, the neutral bar fill, out-of-scale rung names.
- **Ink, Third** (#8a919c): tertiary text: placeholders, rests and sustains, the empty ladder's labels, counts inside tabs, the arrow between the two keys.
- **Rule** (rgba(241, 242, 244, 0.16)): the hairline between things: under tabs, between table rows, the strip's top edge, out-of-scale rungs, unselected timeline blocks, the subdominant chord's fill.
- **Rule, Firm** (rgba(241, 242, 244, 0.3)): the hairline around a control or the sheet, in-scale rungs, the unplayed waveform, the dominant chord's fill, a sustain lit under the playhead.
- **Rule, Soft** (rgba(241, 242, 244, 0.08)): grid lines inside the letter grid, beat marks on the waveform, the no-chord block.
- **On Colour** (#ffffff): text on a red or blue fill; its secondary line is white at 80% (rgba(255, 255, 255, 0.8)).
- **Paper** (#fbfaf7): the sheet the staff and keyboard are printed on, whatever the desk.
- **Paper Ink** (#1a1a1a): text on paper, and text on an inverted-ink cell or rung.
- **Key Black** (#111317): the keyboard's black keys.

### Named Rules
**The One Red Rule.** Red belongs to the keynote, to the single primary action and to the playhead's pointer, nothing else: tonic rungs, the tonic chord's outline, the selected tab's underline, Play, the playhead line and the note it touches on the staff. Audit: point at any red thing and ask whether it is the keynote, the one thing to press or the pointer; if none, it is the wrong ink.

**The Transposed Blue Rule.** Blue appears only once the music has been moved: the transposed key, chip, interval, keys, arrow and band. Audit: set the transposition to 0 and no blue should remain on screen.

**The Inverted Ink Rule.** On the dark surfaces the note under the playhead is lit by inverting the page, light fill (#f1f2f4) and dark text (#1a1a1a), never by a colour; a sustain or rest under the playhead takes the firm rule as its fill instead, so the lit cell is always a sounding note. On paper, where the ink is already dark, the sounding note is red instead.

**The Paper Rule.** The staff and the keyboard are printed on paper (#fbfaf7) whatever the desk; notation never sits on the dark.

## Typography
**Display Font:** Besley (self-hosted woff2, a 400–900 variable axis, italic included), falling back to Georgia and Times New Roman. A Clarendon-flavoured slab that reads as a printed chart's titling; it appears only where music is named.

**Body Font:** Libre Franklin (self-hosted, a 100–900 variable axis), falling back to system-ui. Plain, slightly wide, with tabular numerals turned on at the root.

**Notation Font:** Noto Music (self-hosted, 400) sits second in the body stack so accidentals and quarter-tone glyphs (♯ ♭ 𝄳 𝄲) render in a music face without a wrapper element.

**Mono:** the system monospace stack (ui-monospace, SF Mono, Menlo, Consolas) is used once, for the install command on the landing page; no monospace face is shipped.

### Hierarchy
- **Display** (Besley 700, clamp(2rem, 1.2rem + 3vw, 3.25rem), 1.1, −0.01em, balanced wrapping): the landing headline, held to 20ch. The live tuner readout takes the same voice at a fixed 3rem/1.
- **Headline** (Besley 700, 2rem, 1.1, −0.01em): the key name at the head of the ladder, re-animated when the key changes. The key pair on the Transpose tab takes it at 1.75rem; the wordmark at 1.25rem.
- **Title** (Besley 600, 1.5rem, 1.2, −0.005em): the sheet's printed-part title. Landing section titles run from 1.5rem to 2.125rem at 700.
- **Title, small** (Besley 600, 1.25rem, 1.2): the default h2, the dropzone's one-line invitation, landing card titles at 1.125rem.
- **Heading** (Libre Franklin 600, 0.875rem, 1.2): every h3 inside the sheet and the rail panels. A heading is interface, so it is set in the UI face, not the display face.
- **Body** (Libre Franklin 400, 14px, 1.5, tabular numerals): the analysis window's text, notes held to 72ch. The landing page sets its root a point larger (15px/1.55) and its lede at 1.125rem for reading at arm's length.
- **Label** (Libre Franklin 500, 0.8125rem, 1.5): chips, small buttons, rung names, facts, hints, table heads, legends, field labels; the most-used size in both stylesheets.
- **Caption** (Libre Franklin 400, 0.75rem, 1.3): slider ticks, out-of-scale rung names, partial numbers. Ladder column heads take 500 with 0.01em tracking; the grid's cent marks and the phone-width ladder drop to 0.625rem.
- **Mono** (0.875rem, 1.5): the install command, on an inset with a hairline.

### Named Rules
**The Besley for Names Rule.** Besley is reserved for naming music: key names, the sheet's title, the headline, the dropzone's invitation. Anything that is interface (headings, tabs, buttons, facts, labels) is Libre Franklin. Audit: a Besley string should be something a musician would say aloud.

**The Tabular Numerals Rule.** Numerals are tabular on the body (font-variant-numeric: tabular-nums), so BPM, elapsed time, percentages and cents align in columns without a monospace face.

## Layout
The analysis window is a full-height column: a top bar (min-height 60px, padding 0 24px) laid out as a three-column grid with 24px gaps (wordmark, a transport centred and capped at 640px, actions), a ruled transport strip (margin 14px 28px 0, 56px waveform canvas), then the workspace. The workspace is centred at a 1360px maximum with 24px side padding and 48px below, a two-column grid of `minmax(0, 1fr) 380px` with a 24px gutter; the sheet fills the left column, the rail on the right is sticky 16px from the top and stacks its panels 16px apart.

Inside the sheet: the head is padded 22px 28px 0, tabs are inset 28px with a 12px gap above them, the body is padded 20px 28px 28px with 18px between blocks, and two-column detail grids (`grid-2`) use 24px 32px gaps. Panels are padded 18px 20px 20px. The ladder is laid out on a 28px rung step, 13 rungs tall (364px), with a seven-track column grid (`10px minmax(0, 1.05fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.05fr) minmax(0, 1.75fr) minmax(0, 0.75fr)`) that both the column heads and the rungs share.

The landing page wraps at 1200px with 24px side padding. Its hero is the window itself: a framed replica with the same bar, strip and two-column body (380px rail, 20px padding and gaps). Sections sit 72px apart (56px on phones) and open with a 5/7 head grid and 48px gutters; the statement band is a shell-coloured strip padded 64px with hairlines above and below.

Breakpoints, observed: 1280px (the landing hides the privacy note in its bar), 1100px (the rail narrows to 340px), 900px (one column, 16px padding, the rail goes static and follows the sheet, tool rows fold behind a toggle), 480px (the ladder's columns tighten and its captions drop to 0.625rem, the brand subtitle hides).

Spacing rhythm inside the window runs 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28: gaps between siblings are 8–12, between blocks 16–24, and 28 is the sheet's inner margin and the ladder's rung. Density is one recording, one sheet; the facts row at the head of the sheet is the only place numbers sit before the music.

## Elevation & Depth
Depth is tonal first. The desk, the shell, the sheet and its insets are four steps of the same cool grey, and the eye reads one surface as lying on another from the step and the hairline between them, not from a shadow. Controls sit flush: a button is a sheet-coloured box with a firm hairline, and its hover is one tonal step up, not a lift.

**The One Lift Rule.** One shadow exists in the world, `--lift`, and it sits under the sheet in the window and under the window frame on the landing page; nothing else casts a shadow. Audit: if a second shadow appears, the surface it is on should have been a tonal step instead.

**Shadow Vocabulary:**
- **lift** (`0 1px 2px rgba(0, 0, 0, 0.3), 0 12px 28px -18px rgba(0, 0, 0, 0.6)`): a tight contact edge and a soft, under-cut spread; the sheet and the landing's window frame only.
- **focus ring** (`0 0 0 3px #4a2a26` on inputs, with `outline: 2px solid #f0714f; outline-offset: 2px` on every :focus-visible): the only other box-shadow, and it is a ring, not depth.

No backdrop blur, no glow, no inner shadow.

## Shapes
Corners are 2px on every box: buttons, chips, inputs, the sheet, panels, the dropzone, the timeline, the paper, the letter grid, result rows. The 6px-high tracks (meter, progress, bar charts) take 3px, half their height, so they read as fully rounded bars; the landing's window frame also takes 3px. Swatches, voice-range bands and piano keys take 1px; the brand mark, the slider thumb and the tonic dots under the keyboard are circles.

Borders are hairlines in three strengths: the rule (16% ink) between things, the firm rule (30%) around a control or the sheet, the soft rule (8%) inside grids. The dropzone is a 1.5px dashed firm rule; an empty tonic rung is a 2px dashed firm rule. The only 2px solid lines in the world are red: the tonic rung and the selected tab's underline.

**The Hairline Rule.** Separation is a 1px rule at one of three strengths, never a thicker line and never a second background; the ladder's rung names are set on the shell colour so they interrupt the hairline rung, as a printed chart's labels do.

Recurring forms: the rung (a hairline with names set on it, the tonic's a 2px red line with red-filled names), the cell (a 16-per-bar grid with hairline beat marks), the block (a chord's span on the timeline, filled by its function), the track (a 6px bar with a hairline border).

## Components

### Buttons
Flush, hairlined, one tonal step on hover. Default: sheet fill, firm-rule border, ink text, 34px tall, 0 12px padding, 2px corners, 500 weight; hover raises the fill to the inset shade and firms the border to second ink; active drops to the raised shell. **Primary** is the one red thing to press: red fill and border, white text, hover to pressed red; used for Play, Choose a file, Open the window. **Quiet** is transparent with the firm-rule border; hover lays a 6% ink wash. **Toggled** (`.active`) inverts: ink fill, desk text, for a control that is currently on (Stop while the synth plays). **Small** is 28px with 0 10px padding at label size; **icon** is a 34px square. Disabled is the same button at 45% opacity with a not-allowed cursor. Focus is the 2px red-ink outline. The landing's buttons are the same with a 38px height (46px for the one big install button) and 0 14px padding.

### Segmented control
A hairlined box of sheet colour holding flush buttons 32px tall, divided by hairlines, text in second ink; hover brings the text to ink on the inset shade; the selected segment inverts to ink fill and desk text.

### Chips
24px tall, 0 9px padding, label size at 500, 2px corners. Default: sheet fill with a firm-rule border, for chord names as recorded and spectral peaks. **Red** for the keynote; **blue** only for the transposed names, with its secondary span in white at 80%; **plain** drops the border on the inset shade.

### Inputs
Select, text and search fields share the button's box: sheet fill, firm hairline, 34px, 0 10px padding, ink text, third-ink placeholder; hover firms the border to second ink; focus turns the border red ink and adds the 3px red-tint ring. Range inputs take the native control with `accent-color` red. Field labels are label-size second ink stacked 4px above the control. Checkboxes sit inline with 6px gaps at body size in second ink.

### Tabs
A hairline under a row of flush text buttons (10px 14px padding, first flush left, 500 weight) in second ink; hover to ink; the selected tab is ink with a 2px red underline sitting on the hairline. A count inside a tab is third ink at 400. The same component names the notation system on the ladder's column heads at caption size.

### Panel
A rail card: shell fill, firm hairline, 2px corners, 18px 20px 20px padding, an h3 heading 10px above its content, hints in label-size second ink. The ladder panel, the scale matches and the transpose controls are panels.

### Sheet
The working surface: sheet fill, firm hairline, 2px corners, the one lift shadow, a minimum 560px tall before analysis. Its head is a title with a secondary line on the left and a right-aligned facts row (label-size second ink with bold ink values, 18px gaps). Insets on the sheet (dropzone, grid, timeline, notice) take the inset shade with a rule-strength hairline.

### Dropzone
A 1.5px dashed firm rule around the inset shade, 44px 28px padding, centred: a Besley 1.25rem invitation in ink, a label line in second ink, and a primary button 10px below. Hover or a file held over it turns the dash red ink and the fill red tint.

### Ladder (signature)
The modulator. A Besley 2rem key name heads it with a label line beneath (confidence and relative key; or, when transposed, the interval in blue ink with the old key struck through in second ink), then up to three alternative keys as 26px hairlined pills. Column heads are tabs at caption size. Thirteen rungs on a 28px step: each is a hairline (rule for out-of-scale pitches, firm rule for scale tones) with names set on it, every name backed by the shell colour so it interrupts the line. Names are label size at 500 in ink, the selected system's column at 700; out-of-scale names shrink to caption size in second ink and vanish where a quarter-tone rung crowds them. The tonic rungs (both octaves) are a 2px red line with red-filled, white, 600-weight names. The rung of the note sounding now inverts to ink fill and paper-ink text, its line in ink; a tonic rung that is also sounding keeps the ink fill and sets its names in pressed red. Fixed-pitch columns (Western, Maqam) re-ink with a 2px rise over 0.3s when the music is transposed; relative columns hold still. Empty, the ladder shows bare out-of-scale rungs with dashed tonic lines and third-ink column heads.

### Letter grid (signature)
A Bhatkhande-style bar: a bar number in label-size second ink at the left, then sixteen equal cells in a firm-hairlined inset with a chord row above (label size, 600, second ink) and note cells below (1rem, 500, 7px 2px 8px padding, 38px minimum). Cells are divided by soft hairlines, beats by firm ones; upper-octave notes are ink, lower-octave second ink, sustains ("–") and rests ("·") third ink at 400. The cell under the playhead inverts to ink fill and paper-ink text; a sustain or rest under it fills with the firm rule instead. Cent marks sit under a note at 0.625rem.

### Chord timeline (signature)
An 88px canvas on the inset shade with a hairline border. Each chord is a block filled by its function in the key: the dominant in the firm rule, the subdominant in the rule, every other chord (the tonic included) on the inset shade, no chord in the soft rule. The tonic is marked instead by a 1px red-ink outline and a red-ink label; other blocks carry a 1px rule border. The block under the playhead fills red with white labels and a 2px red-ink outline, the one place on the dark where "now" is red rather than inverted ink. Labels are 13px 600 with the roman numeral 12px beneath in second ink. The playhead is a 2px red-ink line. The transport strip's waveform follows the same scheme: unplayed peaks in the firm rule, the elapsed part in ink, beat marks in the soft rule, the tracked melody a 1.5px red-ink line, the playhead 2px red ink.

### Paper
The staff (VexFlow SVG) and the keyboard are drawn on paper: paper fill, paper-ink text, a rule-strength hairline, 2px corners, 10px padding, scrolling sideways if it must. On the staff the note under the playhead is repainted red, the chart's pointer, since ink cannot invert on paper. On the keyboard, recorded scale tones are red, transposed tones blue, a tone in both split half and half with a hard stop, tonics marked by red-ink and blue-ink dots beneath; the black keys are key black.

### Bars and tracks
A label, a 6px track (inset shade, hairline, 3px corners) and a right-aligned value in second ink on a `minmax(120px, 160px) 1fr 44px` grid. The fill is second ink; the one accented row (the best match, the first bar) is red. The meter and progress bars share the track and fill red.

### Tables
`table.simple`: body size, 6px 8px cell padding, hairlines between rows, heads in label-size second ink at 500. Landing tables run at 0.9375rem with 8px 10px padding; the highlighted row sits on the inset shade with its key cell in red ink at 600.

### Notices
**Error**: red fill, white text, 10px 14px padding, prefixed "Problem:" in 600. **Notice**: inset shade, second-ink label text. **Progress**: a hairlined inset (16px 20px) with a stage line and a red-filled track whose width eases over 0.2s. The chord summary's empty state is a dashed firm-rule box with centred second-ink text.

## Do's and Don'ts

### Do:
- **Do** separate surfaces by a tonal step and a 1px rule at 16%, 30% or 8% ink; the one shadow (`--lift`) belongs to the sheet and the landing's window frame alone.
- **Do** fill the keynote and the primary action with Printer's Red (#cf4028) and white text; use Red Ink (#f0714f) when red must be text or a thin line on the dark.
- **Do** light the note under the playhead with inverted ink (#f1f2f4 fill, #1a1a1a text) on the dark surfaces and red (#cf4028) on paper, and give a sustain or rest under it the firm rule instead.
- **Do** print the staff and the keyboard on Paper (#fbfaf7) with Paper Ink (#1a1a1a), whatever the desk colour.
- **Do** set key names, the sheet's title and the headline in Besley; set headings, tabs, buttons, facts and labels in Libre Franklin at 0.8125rem/500 for labels and 0.875rem/600 for headings.
- **Do** keep 2px corners on every box, 3px only on 6px tracks, and 28px as the ladder's rung step.
- **Do** keep `font-variant-numeric: tabular-nums` on the body so times, BPM and percentages align.
- **Do** honour `prefers-reduced-motion` by collapsing every transition and the `ink-in` animation to 0.01ms, as both stylesheets already do.

### Don't:
- **Don't** use Transposition Blue (#2f6fd0) or Blue Ink (#7fb0f5) for anything but the transposed state; with the transposition at 0 no blue may remain on screen.
- **Don't** add a second red: the selected tab's underline, the playhead and the tonic rung are already red, so a new accent must be ink or a tonal step.
- **Don't** blend a gradient; the one `linearGradient` in the build is a hard 50% red|blue split for a key in both scales, and that is the only split permitted.
- **Don't** cast a second shadow, blur a backdrop or glow a focus; focus is the 2px red-ink outline, or the 3px red-tint ring on inputs.
- **Don't** set notation on the dark: a staff, a keyboard or a printed part belongs on paper.
- **Don't** add icons; the build's only icon is the transport's play/pause mark as a 12px inline SVG path in currentColor, and the Transpose tab's arrow is the same device.
- **Don't** put numbers before the music: the facts row at the head of the sheet is the only place figures precede the notation, and spectra and heuristics stay behind the Details tab.
- **Don't** use a display face from the system; Besley and Libre Franklin are self-hosted woff2 and the only faces besides the system monospace for a code line.
