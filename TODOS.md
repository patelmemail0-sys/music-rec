# TODOS

## Landing page

### Derive the worked-example copy from the landing data

**What:** Generate the remaining hardcoded phrases in `scripts/landing/build-page.mjs` from `landing/data/*.json` or assert them at build time.

**Why:** The notation-tab sentences used to hardcode their note runs and one of them contradicted the tiles beside it; those now derive from the melody data, and the hero window's key and BPM, the recording count and the scale-match sentence followed on 2026-12-23. The chord names in the chords card ("I, V and V7") still match the data by hand, nothing checks them, and `landing/tracks/` is gitignored, so a clone cannot re-run the analyzer to re-verify.

**Context:** Found by the pre-landing adversarial review. The `opening(d, sys)` helper beside `TABS` shows the pattern; apply it, or a build-time assertion, to the phrases that still carry note names by hand (search the file for `V7`).

**Effort:** S
**Priority:** P3
**Depends on:** None

### Keep the asset kit's demo and catalog files out of the publish

**What:** Exclude `public/assets/**/demo.html`, the `index.json`/`meta.json` catalogs and `ui/window/fragment.*` from `dist/`.

**Why:** Vite copies `public/` whole, so the unlinked `public/assets/moments/liquid-type/demo.html` ships and would load Google Fonts if opened, while `privacy.html` promises no third-party requests beyond the one it names.

**Context:** Found by the pre-landing adversarial review (noted). Either delete the files from the kit or filter them in `vite.config.ts` (a `publicDir` copy filter or an ignore list in the build script).

**Effort:** S
**Priority:** P3
**Depends on:** None

### Make og:image an absolute URL

**What:** Emit `og:image` (and the canonical link) in `scripts/landing/build-page.mjs` with the site's public origin.

**Why:** Link scrapers want an absolute image URL, so the regenerated `share.jpg` card does not show up when the landing page is shared until the origin is set.

**Context:** The canonical URL at line 184 is still a commented placeholder because the domain is not decided. Once it is, set it in one place and build both tags from it.

**Effort:** S
**Priority:** P3
**Depends on:** The public domain for the landing page

### Trim the share card's typographic polish

**What:** Revisit `scripts/landing/share.html` tracking, glow and the kicker-above-heading treatment, then re-render `share.jpg`.

**Why:** Design-lite review noted the card's display tracking and glow as heavier than the rest of the obsidian look, and the kicker sitting above the heading (lines 40, 65, 77).

**Context:** Advisory, not a defect. Re-render through the share-card script and compare at 1200×630.

**Effort:** S
**Priority:** P3
**Depends on:** None

## Raga recognition

### Try the Indian-or-Western guess on more kinds of music

**What:** Carnatic concerts, film songs, bhajans, qawwali, and home recordings of one singer, through `scripts/ragas/evaluate-audio.ts`.

**Why:** The guess was only tried on Hindustani concerts and Western songs. It looks for one melody over a drone, so a film song with chords counts as Western, and nobody has checked what listeners expect there.

**Context:** `src/audio/features.ts` has the rule and `src/audio/drone.ts` the measurements behind it. Misses are mostly concerts with a loud tabla or harmonium and a faint tanpura.

**Effort:** M
**Priority:** P2
**Depends on:** Recordings of those kinds

### Show the drone-free melody in the notation of a concert

**What:** Use `leadCurve` for the notes and the pitch line when the recording is a raga performance.

**Why:** The raga card reads a melody without the tanpura, while the Notation tab still writes the older one, which holds drone notes through the singer's breaths.

**Effort:** S
**Priority:** P2
**Depends on:** None

### Add the ragas that get confident wrong names

**What:** Records for Paraj, Sohani, Poorva (Purvi), Gauri and Sawani.

**Why:** Of 39 concerts in ragas the app does not know, these five, and Bahar before it was added on 2026-12-24, were named confidently as another raga (Puriya Dhanashree, Puriya, Lalit, Jog, Bilaskhani Todi).

**Effort:** M
**Priority:** P2
**Depends on:** None

### Check Apple's terms before publishing the app

**What:** Read what Apple allows with iTunes previews, and if learning from them is not allowed, train without them (`learn()` in `scripts/ragas/train.ts` takes an empty list) or find other recordings.

**Why:** `melodies.json` is learned partly from the melody lines of 1,867 previews. No audio is stored or shipped, but nobody has checked whether the terms allow it. Without them previews go from 310 to 262 right of 384.

**Effort:** S
**Priority:** P1 before the app is given to anyone else
**Depends on:** None

### Tell the closest pairs apart

**What:** More concerts, with known Sa, of Deshkar, Dhani, Puriya, Marwa, Shuddha Kalyan and Tilak Kamod.

**Why:** What is left of the mistakes is mostly between close relatives: Marwa and Puriya, Deshkar and Bhupali or Shuddha Kalyan, Dhani and Pilu, Khamaj and Alhaiya Bilawal. Learning all ragas against each other at once, and listening for movement over a whole second, were both tried on 2026-12-24 and did not help.

**Effort:** M
**Priority:** P2
**Depends on:** The recordings

### Have a musician check the raga records

**What:** A Hindustani musician reads `src/theory/ragas/*.ts`, starting with `pakad`, `nyas` and `feeling`.

**Why:** The records were drafted by an AI model and checked against web references. Mood and feeling were not checked against anything.

**Effort:** M
**Priority:** P2
**Depends on:** A willing musician

## Workspace UI

### Show the "audio shifted" state on narrow screens

**What:** Keep a visible indicator that playback runs at a non-1 rate when the dock chips are hidden.

**Why:** `src/styles.css` hides `.dock .chip` at widths of 700px and below, and the dock chip in `src/components/Dock.tsx` is the only place that says the audio is shifted once the user leaves the Transpose tab.

**Context:** Noted by the red-team review. A compact glyph in the dock's meta row, or keeping that one chip visible, would do.

**Effort:** S
**Priority:** P3
**Depends on:** None

### Reset search results when a new search starts

**What:** Clear `results` at the start of `search()` in `src/components/InputPanel.tsx`.

**Why:** The empty-state notice interpolates the live query while `results` still holds the previous search's value, so the text can go stale or flash for a different query.

**Context:** Noted by the red-team review; follow-on to the pass-1 empty-state fix.

**Effort:** S
**Priority:** P3
**Depends on:** None

### Use one glass layer on the tabs bar

**What:** Collapse the stacked frosted-glass backgrounds behind the tab strip in `src/styles.css` into a single layer.

**Why:** Two backdrop-filter layers over the same area cost paint time on scroll and read slightly muddy against the obsidian background.

**Context:** Advisory from the pass-1 design-lite review (around line 179 of `src/styles.css`).

**Effort:** S
**Priority:** P3
**Depends on:** None

### Memoize the notation slice

**What:** Memoize the per-tab slice computed in `src/components/NotationPanel.tsx` (around line 46).

**Why:** It recomputes on every render, including the 125 ms player ticks, for no visible change.

**Context:** Advisory from the pass-1 review; wrap it in `useMemo` keyed on the analysis and the selected system.

**Effort:** S
**Priority:** P3
**Depends on:** None

## Tests

### Cover useAudioPlayer in a DOM test

**What:** Add a jsdom test for `src/hooks/useAudioPlayer.ts` (the throttled time updates and the subscribe path).

**Why:** The hook was rewritten on this branch and has no test; the suite runs in the node environment only.

**Context:** Noted as a coverage gap by the pass-1 review (line 97). Needs a `@vitest-environment jsdom` file and a stubbed `HTMLAudioElement`.

**Effort:** M
**Priority:** P3
**Depends on:** None

### Give resampleTo a test seam

**What:** Export or relocate `resampleTo` from `scripts/landing/analyze.ts` so its identity, length-rounding and anti-alias branches can be unit-tested.

**Why:** Every baked landing figure now passes through it and only the end-to-end analyzer run exercises it.

**Context:** Noted by the pass-2 review (line 44); the helper is not exported today.

**Effort:** S
**Priority:** P3
**Depends on:** None

## Completed

### Mark the real tonic in the "Degrees" ladder

**What:** Highlight the tonic pitch class in each notation tab's ladder by data, not by position.

**Why:** `scripts/landing/build-page.mjs` highlights the ladder's second label through a positional CSS rule (`.mr-ladder > span:nth-child(3)`), and the per-label ternary at line 141 is dead. `scalePitchClasses()` sorts pitch classes ascending from C, so the second label is the tonic only when the key happens to sort that way: today the Sargam (Bhupali, D), Maqam (Rast, C) and Jianpu (Sakura, A minor) tabs mark the wrong note, and only Solfège (Ode to Joy, D) is right. The page's claim is that it labels degrees correctly in each tradition.

**Context:** Found by the pre-landing adversarial review (noted, not fixed, under the frozen review scope). Have `scripts/landing/analyze.ts` emit the tonic index (or rotate `pitchClassLabels` to start at `keys[0].tonicPc`), give that span a class, and drop the `nth-child` rule. The `Sa = pitchClassLabels.western[1]` label at line 88 makes the same assumption. Rebuild with `bun run build` so `index.html` is regenerated.

**Effort:** S
**Priority:** P2
**Depends on:** None

**Completed:** 2026-12-23 (no version; `scripts/landing/tonic.mjs` derives the index from the key, `tests/landing-tonic.test.ts` guards it)
