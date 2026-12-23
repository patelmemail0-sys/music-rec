---
version: 1
slug: "app-html"
primary_target: "app.html"
related_targets: ["index.html"]
---

# Surface brief: the analysis window (app.html)

Scope: the whole analysis window (src/App.tsx, src/components/*, src/styles.css), the Mac app's main surface; the landing page (index.html, via scripts/landing/build-page.mjs) is a related surface in the same world with its own brief.
Mode: Operate. Platform: web (Electron shell on macOS; phone browsers required).
Audience: learners across traditions first, then working musicians, then curious listeners (PRODUCT.md).
Job: see a recording written out in the notation you read, trust its key and chords, transpose it.
Proof: the analyzer's own confidence, alternatives and limits printed on the sheet; everything on-device.
Constraints: notation leads once analysis finishes; advanced detail (harmonics, framework heuristics, spectral peaks) may move behind tabs or disclosure, nothing removed; not a generic SaaS dashboard, not dense before the music is visible.

## Direction contract

THESIS: The analysis window is a modulator chart: a ladder of pitches whose rungs carry every tradition's names side by side, the keynote in printer's red, with the music written out on a white sheet beside it. It refuses the audio-tool default of a waveform header over a grid of stat tiles.

OWN-WORLD: The modulator chart printed dark (the user's pick over the buff-and-manila card, 2026-12-23): a dark grey desk (#15181d), a dark shell for the top bar and rail panels (#1d2127), a working sheet one shade lighter (#1f242b, #2a3038 for insets), light ink (#f1f2f4, #b4bac4 secondary, #8a919c tertiary), one red as fill for the keynote and primary action (#cf4028, white text) and as text (#f0714f), blue as fill for the transposed state only (#2f6fd0, text #7fb0f5), the note under the playhead lit in inverted ink; the staff and keyboard are printed on paper (#fbfaf7) whatever the desk. Besley for titles and key names, Libre Franklin for UI and body, Noto Music for accidentals. 2px radius, hairline rules, no gradients.

STORY: A musician drops a recording, reads the tune on the sheet in the notation they know, sees on the ladder what key it is in and what its scale is called in every tradition, slides the ladder to transpose everything together, and trusts it because confidence, alternatives and limits are printed on the sheet and the foot says nothing left the device.

FIRST VIEWPORT: At 1280 wide, a dark top bar: wordmark left, the source's name and a Play/Pause transport with elapsed time centre, Another recording right. Below, a two-column workspace on the dark desk: left eight columns, the sheet, with a printed-part header (title, key, tempo, tuning, confidence), the scrubber as a ruled strip under it, and tabs Notation, Chords, Transpose, Details over the staff or letter grid; right four columns, the ladder card: the key name set large in Besley, the pitch ladder with a column per tradition, the keynote rungs in red and the rung of the note playing lit in inverted ink, and the transpose controls (−1, slider, +1, Reset, Keynote to C, Keynote to A) directly under it. Before analysis the sheet is the dropzone with Upload, Record and Search tabs, and the ladder stands empty with a one-line explanation. Primary action: Drop or choose a file before analysis, Play after.

FORM: Modulator chart (the Curwen tonic sol-fa modulator), candidate 1 of 7 on the grounded list, taken as Impeccable's pick when the roll assigned candidate 3 (Pencilled part) and the user chose the pick. seed:4e789a5be927f88a.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Open decisions
- Whether the Details tab also holds the framework heuristic bars or they go to a footnote.
- Phone layout order: sheet first, ladder second (decided), details last.
