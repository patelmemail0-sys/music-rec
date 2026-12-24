# Music Rec — any audio → music notation → any scale

Music Rec listens to a piece of music and writes it down. It takes an **MP3 / WAV / M4A / OGG upload**, a **live microphone recording**, or a **song found by search**, works out the **key, tempo, tuning, chords, melody, bass line and harmonics**, and then lets you read the same music in several notation systems:

| System | What you get |
| --- | --- |
| Western | Staff notation (VexFlow) with key signature, ties, beams and chord symbols, or a letter grid |
| Solfège (movable Do) | Do Re Mi… relative to the tonic, with chromatic syllables |
| Hindustani sargam | S r R g G m M P d D n N (Bhatkhande): komal in lowercase, tivra Ma as M, octave dots |
| Carnatic sargam | 16 swarasthanas (R1/R2/R3, G1/G2/G3 …) labelled by the best-matching melakarta |

The pitches never change between systems; only the vocabulary and the frame of reference (Sa / Do) do. A song in C major is therefore shown at once as *Major (Ionian)*, *Bilawal thaat* and *Dheerasankarabharanam (Mela 29)*, and a Hindi song is analysed the same way and can be read as Western staff.

Everything runs in the browser. Nothing is uploaded anywhere.

## Features

- **Three inputs**: drag-and-drop upload, live recording with a real-time tuner readout, or search the iTunes catalog and analyse the preview (usually 90 seconds in the Mac app, 30 in a browser). Under a minute of music, no raga is named and the rest is marked as a rough guess.
- **Key** (Krumhansl–Kessler profile correlation) with confidence and clickable alternatives; the chosen key sets the tonic for every relative notation.
- **Tempo and tuning**: BPM from a spectral-flux onset envelope; tuning offset from A440 estimated from spectral peaks and used to correct all pitch bins.
- **Original scale, named in every tradition**: a quarter-tone (24-bin) chroma histogram is fitted against 123 scales — Western modes and pentatonics, the 10 Hindustani thaats plus common ragas, and all 72 Carnatic melakartas (generated) plus janya ragas.
- **Raga, with the reasons**: 48 Hindustani ragas described by their phrases, resting notes, ascent and descent, and by how recorded performances of them move, so ragas with identical notes (Bhupali and Deshkar, Marwa and Puriya) can be told apart. The card shows which phrases were heard and when, which notes the melody rested on, the raga it is easily confused with and how to hear the difference, and its time and mood.
- **Musical-framework guess**: says whether the audio behaves like Indian classical music (one melody over a steady drone) or Western music (a tune among chords, bass and other parts). One button corrects it.
- **Key & best-fitting harmonics**: the overtone series of the tonic measured against the averaged spectrum (which partials the recording actually emphasises, and how far natural harmonics 7, 11, 13 sit from piano keys), the strongest spectral peaks, and the share of time spent on tonic / dominant / subdominant functions.
- **Notation** for the melody (predominant pitch, usually the lead vocal), the bass line, or chords only; 4/4 grid with 16th-note quantization, paginated.
- **Chord timeline** with roman numerals, synced to playback; click to seek.
- **Transpose & visualise**: a −12…+12 semitone slider that re-notates everything live, shows original vs transposed scale tones on a keyboard, the move on the circle of fifths, the melody range against voice types, chords before/after, and lets you hear the transposed transcription with a built-in synth (or pitch-shift the original recording).

## Getting started

```bash
bun install
bun dev          # http://localhost:5173
```

Other scripts:

```bash
bun run build    # production build in dist/
bun run preview  # serve the build
bun run test     # unit tests (theory + DSP) with vitest
bun run lint
```

`npm` works just as well as `bun`.

## Install it as a Mac app

The desktop build wraps the same web app in an Electron window with a local server, so file drops,
live recording and song search work as in the browser, and the app sits in Launchpad, Spotlight
and the Dock like any other.

**One command, on the Mac it will run on** (needs git; everything else is fetched):

```bash
curl -fsSL https://raw.githubusercontent.com/patelmemail0-sys/music-rec/claude/music-rec-app/scripts/install-mac.sh | bash
```

It clones the source into `~/music-rec` (or updates it), builds with Bun or Node 20+ (installing Bun
from bun.sh when neither is there), packages `Music Rec.app`, signs it ad hoc and copies it to
`/Applications` (or `~/Applications`), then opens it. Run the same command again to update. The first
recording asks for microphone access through the usual macOS dialog.

From a checkout the same thing is:

```bash
bun run mac        # or: npm run mac
```

- `bun run mac:dmg` makes a disk image in `release/` to share instead of installing.
- `bun run app` opens the desktop window from the last build without packaging.
- Every push to this branch also builds disk images for Apple Silicon and Intel on GitHub
  (Actions, the "Mac app" workflow, artifact "Music-Rec-mac"). Those are signed ad hoc but not
  notarised, so the first launch of a downloaded copy is refused once; allow it under System
  Settings, Privacy & Security, "Open Anyway", or build locally with the command above, which
  needs no such step.

## How the analysis works

All DSP lives in `src/audio/` and runs in a Web Worker (`src/workers/analysis.worker.ts`), so the UI stays responsive. Audio is decoded with the Web Audio API and downmixed to mono at 22.05 kHz.

1. **Spectral pass** — 4096-point STFT (hop 512). Each frame's spectral peaks are picked with parabolic interpolation and stored with compressed magnitudes; Hann-window sidelobes are masked. Spectral flux and an average log-spectrum are accumulated at the same time.
2. **Tuning & chroma** — the circular mean of peak deviations gives the tuning offset; peaks are then binned into 24 quarter-tone chroma bins (global and per frame).
3. **Key** — correlation of the 12-bin chroma with Krumhansl–Kessler major/minor profiles.
4. **Chords** — the per-frame chromagram is smoothed (~0.4 s) and matched against major, minor, diminished, augmented, 7th and sus templates by cosine similarity, then segmented and cleaned.
5. **Melody** — harmonic-summation salience over the stored peaks for each candidate fundamental, decoded with a Viterbi pass that includes an explicit unvoiced state (a compact take on the MELODIA idea). Frames become note events with a median pitch and a cents deviation.
6. **Bass** — YIN (FFT-accelerated) on a low-passed copy of the signal.
7. **Tempo** — autocorrelation of the detrended onset envelope with a log-normal tempo prior; the beat phase is the grid that captures the most onset energy.
8. **Scale fit** (`src/theory/scaleFit.ts`) — every scale × tonic is scored by in-scale minus out-of-scale chroma energy, with a tonic/fifth bonus and a penalty for scale degrees that never sound. The top matches per tradition are shown; the tonic is fixed to the detected (or chosen) key so all systems agree on Sa.
9. **Raga fit** (`src/theory/ragaFit.ts`) — whatever keeps sounding at one pitch while the voice is elsewhere is taken out as the drone (`src/audio/drone.ts`), the melody left over is split into held notes and slides (`src/audio/swara.ts`), then every raga in `src/theory/ragas/` is scored on six clues: note balance, note-to-note movement, signature phrases, resting notes, register, and steps that break its ascent or descent. The way the melody moves is also compared with what the app learned from 300 recorded concerts and 1,867 song previews (`src/theory/ragaMelody.ts`): a map of each pitch against the pitch 0.3 seconds before it, which shows the slides a written scale cannot. Sa is where a tanpura would have to be tuned to leave the overtones that never stop sounding (`tanpuraSa` in `src/audio/drone.ts`), weighed together with how well a raga explains the melody from there. Doubt about Sa lowers every percentage. For music judged Indian, this Sa is the tonic everywhere in the app. A match is called clear only when the raga's own turns of phrase were heard or the melody closely matches recordings of it; straight runs along its scale do not count, since any music in those notes has them. A melody unlike every recording of its raga is not named unless it leads by far. Time of day is shown, never scored.

The notation layer (`src/notation/quantize.ts`) snaps note events to a 16th-note grid, fills rests, splits notes across bar lines with ties, and feeds either VexFlow (staff) or a Bhatkhande-style text grid.

## Limitations (honest version)

- Vocals and instruments are **not separated**. The "melody" is the predominant pitch at each moment, which is usually the lead vocal or lead instrument but can jump to a loud guitar or synth line. Chords come from the overall harmony.
- Transcription is **approximate**: expect wrong octaves on fast passages, missed grace notes, and the occasional neighbouring-semitone glitch on heavy vibrato or slides. Use it as a starting point.
- The meter is assumed to be 4/4 and the tempo constant.
- The "musical framework" (Indian or Western) is a heuristic, not a classifier trained on data.
- Raga recognition names the right raga for **67 of 71 concert recordings (94%)** in ragas it knows after ten minutes of listening, and for 64 (90%) from 90 seconds. On 384 iTunes previews it was right for 310 (81%): 84% in the 30 ragas it has learned from whole concerts and 76% in the 18 it has learned from previews only. `PRODUCT.md` has the conditions and the misses. When none of its 48 ragas fits well it says "No clear raga" and lists the closest, but a raga outside its list can still be given a wrong name. The Indian-or-Western guess was right for 48 of 49 concerts and 41 of 46 Western songs it was not adjusted on, and from 90 seconds for 44 and 33; press "This is a raga performance" when it is wrong. The raga details are compiled from references and not yet checked by a musician; see `src/theory/ragas/SOURCES.md`.
- Song search uses the public iTunes Search API (no key). Preview audio must be downloadable cross-origin; if a preview cannot be fetched for analysis, upload the file instead. The dev server proxies `/api/itunes` to avoid CORS; the production build falls back to direct fetch and JSONP. That API only gives 30-second previews; the desktop app reads the longer one from the song's public Apple Music page (`electron/long-preview.cjs`), which browsers may not do, and uses the short one if that fails.
- Pitch-shifting the original recording uses the browser's playback rate, so the tempo changes with the pitch. The synth playback of the transcription is pitch-accurate.

## Measuring and training raga recognition

The app learns from the [Indian Art Music Raga Recognition Dataset (features)](https://zenodo.org/records/7278506) (Music Technology Group, UPF; listed as CC BY 4.0): the pitch tracks of 300 Hindustani concerts in 30 ragas. It also learns from the melody lines of iTunes previews whose title names their raga; Apple's terms for that have not been checked, so check them before publishing the app. It is tested on [Saraga 1.5 Hindustani](https://doi.org/10.5281/zenodo.4301737) (same group; CC BY-NC-SA 4.0, non-commercial), which it never learns from. All of it stays in `data/`, outside git, and no preview's audio is saved.

```bash
bun scripts/ragas/compmusic.ts path/to/RagaDataset   # reads the unpacked dataset the app learns from
bun scripts/ragas/previews.ts                        # looks for previews to learn from and to test on; about an hour
bun scripts/ragas/train.ts                           # writes src/theory/ragas/melodies.json, and five test models that each skip some performers
node scripts/ragas/fetch-saraga.mjs --audio 12       # pitch tracks and 12 recordings, at the pace Zenodo asks for
node scripts/ragas/fetch-western.mjs                 # 92 Western songs, about 610 MB, for the Indian-or-Western guess
bun scripts/ragas/evaluate-audio.ts path/to/saraga1.5_hindustani [90]  # the whole app, from audio; needs ffmpeg and the unpacked dataset
bun scripts/ragas/evaluate-previews.ts               # what a song search gets: iTunes previews that name their raga
bun scripts/ragas/evaluate.ts                        # the engine alone, from the datasets' pitch tracks, and what gets confused
```

In every test a performer the app has learned from is judged by a model that never heard them, under any spelling of the name (`scripts/ragas/performers.ts`). If Zenodo refuses the fetcher, download `saraga1.5_hindustani.zip` (4.1 GB) in a browser and add `--zip path/to/file.zip`, or `--dir path/to/folder` if your browser unpacked it. `bun run test` includes an accuracy check whenever the data is there.

## Project layout

```
src/
  audio/      decoding, FFT, filters, pitch (YIN), melody salience, chroma, tempo, harmonics, pipeline
  theory/     pitch math, scale library (all traditions), notation systems, key, chords, scale fitting, raga recognition, transposition
    ragas/    the raga records, their schema and sources
  notation/   quantization to measures
  components/ React UI (input, waveform, overview cards, scale matches, harmonics, staff/text notation, chord timeline, transpose)
  hooks/      audio player, analysis worker bridge
  search/     iTunes search + preview fetch
  workers/    analysis worker
tests/        vitest unit tests for theory and DSP (synthetic signals)
```
