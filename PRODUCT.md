# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Confirmed (init, 2026-12-23): three primary audiences, in this order.

1. Learners across traditions: students of Hindustani, Carnatic and Western music who want a recording written out in the notation they read (sargam, solfège or staff).
2. Working musicians: singers and players who need a song's key, chords and a quick transposition before a rehearsal or a gig.
3. Curious listeners: hobbyists with no notation background who want to see what a song is made of.

Teachers are not a primary audience (declined in init).

Situation: mostly at a desk in the Mac desktop app (confirmed as the main surface), with a file, a live take or a searched song; also on a phone browser, which must work well (confirmed).

## Product Purpose

Music Rec listens to a recording and writes it down. It finds the key, tempo, tuning, chords, melody, bass line and harmonics, names the scale in every tradition that has a name for it, and shows the same music as Western staff, solfège, or Hindustani or Carnatic sargam. A slider transposes everything together. Success is a user reading a tune in their own notation and trusting the key and chords enough to play from them.

## Positioning

The pitches never change between systems; only the vocabulary and the frame of reference do. One analysis is shown at once as Major (Ionian), Bilawal thaat and Dheerasankarabharanam (Mela 29). Everything runs on the user's device; nothing is uploaded.

## Operating Context

- Mac desktop app (Electron window over the local build) is the main surface; the browser build and a phone browser are secondary but required.
- Inputs: drag-and-drop audio file (MP3, WAV, M4A, OGG, FLAC), live microphone with a tuner readout, or an iTunes catalogue search that analyses the preview (usually 90 seconds in the Mac app, 30 in a browser). With under a minute of music, no raga is named and everything else is marked as a rough guess.
- One recording at a time; analysis takes seconds in a Web Worker with a progress stage; results stay on screen while the user plays, seeks and transposes.
- A public landing page (index.html) introduces the product and opens the analysis window (app.html).

## Capabilities and Constraints

Confirmed functionality: key (Krumhansl–Kessler) with confidence and alternatives; tempo and tuning; chord timeline with roman numerals; melody and bass transcription on a 4/4, 16th-note grid; 123 scales across Western, Hindustani and Carnatic (all 72 melakartas); a heuristic "musical framework" score; Hindustani raga recognition over 48 ragas with its evidence (phrases heard and when, resting notes, direction), look-alikes and how to hear the difference, time and mood; harmonic series against the measured spectrum; VexFlow staff and letter-grid views; a −12…+12 transposition with keyboard, circle of fifths, voice ranges and a built-in synth for playback.

Constraints: transcription of a full mix is approximate; voices and instruments are not separated; no accounts, no server, no uploads. Terminology: Sa and Do are the same tonic; komal/tivra and swarasthanas follow the standard conventions in the README.

Confirmed for the redesign (init): advanced parts (harmonics, framework heuristics and similar detail) may move behind tabs or disclosure to simplify the first view; nothing is removed. Both surfaces, the analysis window and the landing page, are in scope.

Confirmed priorities (new-work questions, 2026-12-23):
- Analysis window: the notation itself leads once analysis finishes; key, chords and tempo sit beside it, scale names across traditions follow.
- Landing page must prove two things before Start: a real tune analysed live (its key, chords and notation moving, not a static picture) and that it is private and offline.
- A polished result feels wrong if it reads as a generic SaaS dashboard (rows of identical cards and stat tiles) or if it is too dense (numbers and labels before the music is visible).

## Brand Commitments

Name: Music Rec. Look (chosen 2026-12-22): obsidian glass, a single dark theme, one sage accent (#8da37f) with warm ochre reserved for the transposed state, Space Grotesk for display type over Geist and Geist Mono. Both surfaces share it. The three-bar mark is kept as the favicon; the note-glyph mark in the app header is not confirmed as binding (open).

## Evidence on Hand

- `landing/data/*.json`: Music Rec's own readings of synthesized renderings of public-domain tunes (Ode to Joy, Greensleeves, Canon in D, Auld Lang Syne, Jingle Bells, God Rest Ye) and raga phrases (Yaman, Bhupali). Any figure shown is the analyzer's reading of a synthesized rendering, and the page must say so.
- Raga recognition, measured on 2026-12-24. The app compares a melody with 48 written raga records and with what it learned from 300 recorded concerts (30 ragas) and 1,867 iTunes previews whose title names their raga (all 48). The owner chose to learn from the previews; Apple's terms for that have not been checked. The figures may be quoted with these conditions:
  - Every performer the app learned from is judged by a model that never heard them, nor anyone they share a tested recording with, nor the same recording sold under another name. Saraga was never learned from. Settings were chosen on half of the Saraga albums and half of the preview performers. The other halves were scored once with these settings, but also in earlier rounds of work, so they are not untouched.
  - **Ten minutes of a concert (Saraga, audio in, nothing else given): right for 67 of 71 (94%)**, in the top three for 70 (99%). On the half not used for settings: 36 of 39.
  - **90 seconds from the middle of the same concerts: right for 64 of 71 (90%)**, in the top three for 68 (96%). On the half not used for settings: 34 of 39.
  - What the previews added, on the same songs and the same split of performers: concerts 61 to 67 at ten minutes and 59 to 64 from 90 seconds, previews 262 to 310. On the half not used for settings: 33 to 36, 35 to 34, and 134 to 152 of 183. (Earlier figures of 64, 60 and 264 used a looser split of performers.)
  - **iTunes previews, 90 seconds, up to eight performers per raga: right for 310 of 384 (81%)**, in the top three for 351 (91%). On the performers not used for settings: 152 of 183 (83%). The song title is the only proof of the raga, and some titles may be wrong.
  - Ragas it has whole concerts of do better than ragas it learned from previews only: 201 of 240 previews (84%) against 109 of 144 (76%). The weakest are Deshkar, Dhani and Puriya (4 of 8 each).
  - Given the pitch track and Sa of the 300 concerts it learned from, performers never heard: 272 (91%) at ten minutes and 245 (82%) from 90 seconds. The written records alone: 246 and 201.
  - Sa is found in 96 of 103 concerts at ten minutes and 94 from 90 seconds.
  - When the card says "clear" it was right for 24 of 24 concerts at ten minutes, 13 of 14 from 90 seconds, and 98 of 99 previews. "Likely": 24 of 24, 22 of 23, and 107 of 118. For the 32 concerts in ragas the app does not know it still said "clear" once at ten minutes and twice from 90 seconds, and "likely" 5 times each.
  - Songs reported by a listener, checked in the packaged app: Shivkumar Sharma's Hansadhwani (92%), Deepak Ram and Enayet Hossain's Bhupali (97%) and "Sakal Ban" from *Heeramandi*, which is in Bahar (35%), all come first. Film songs as a kind have not been tested.
  - From 90 seconds the Indian-or-Western guess is right for 92 of 103 concerts and 74 of 92 songs; on the half not used for tuning, 44 of 49 and 33 of 46. About one Western song in five is taken for Indian.
- The Indian-or-Western guess, measured on 2026-12-24 on the same 103 concerts and on 92 Western songs from the Free Music Archive (`scripts/ragas/western.json`; one song per artist, picked by rule across rock, pop, electronic, hip-hop, folk, classical, jazz, country, soul, blues, old recordings and Celtic, choral, ambient and drone music). The figures may be quoted with these conditions:
  - **On the half it was not adjusted on, it is right for 48 of 49 concerts (98%) and 41 of 46 songs (89%).** Over everything it is 98 of 103 concerts and 84 of 92 songs. The guess it replaced was right for 0 and 43 on the same half.
  - That half was scored once before the last change (35 concerts and 45 songs); the change itself was chosen on the other half only. A looser setting for short clips was then tried on whole recordings too; it cost 7 songs on this half and won no concerts, so whole recordings (three minutes or more) went back to the setting they had.
  - All the Indian recordings are Hindustani concerts from one collection. Carnatic music, film songs, bhajans and other music from outside the West have not been tried. A Western tune over a long pedal note can pass for Indian.
  - The listener can correct the guess in either direction.
- The two synthesised raga recordings are named correctly and kept apart from the ragas that share their notes. The percentages beside raga names are the engine's belief, not an accuracy, and no accuracy may be claimed from them.
- Raga details are compiled from references and not yet checked by a musician (`src/theory/ragas/SOURCES.md`). The app says so on the card.
- No users, testimonials, press or benchmarks yet; none may be invented.
- Fonts: Geist, Geist Mono and Space Grotesk are self-hosted (all SIL OFL, licences in public/fonts).

## Product Principles

1. Same pitches, many vocabularies: every view is one analysis relabelled, never a second opinion.
2. Show the music before the maths: notation, chords and key lead; spectra and heuristics are detail.
3. Earn trust by showing confidence, alternatives and limits rather than hiding them.
4. Private by construction: everything on-device, and the interface says so without making it a feature pitch.
5. Depth on demand: a first view a curious listener understands, detail a learner or musician can open.

## Accessibility & Inclusion

No standard mandated yet. Phone-width layouts are required (confirmed). Notation glyphs (♯ ♭ 𝄳) and non-Latin labels (简谱) must render in the chosen fonts.
