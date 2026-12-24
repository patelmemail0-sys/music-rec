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

Confirmed functionality: key (Krumhansl–Kessler) with confidence and alternatives; tempo and tuning; chord timeline with roman numerals; melody and bass transcription on a 4/4, 16th-note grid; 123 scales across Western, Hindustani and Carnatic (all 72 melakartas); a heuristic "musical framework" score; Hindustani raga recognition over 41 ragas with its evidence (phrases heard and when, resting notes, direction), look-alikes and how to hear the difference, time and mood; harmonic series against the measured spectrum; VexFlow staff and letter-grid views; a −12…+12 transposition with keyboard, circle of fifths, voice ranges and a built-in synth for playback.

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
- Raga recognition, measured on 2026-12-24 on Saraga 1.5 Hindustani (first ten minutes of each concert, audio in, nothing else given). The figures may be quoted with these conditions:
  - **The top match is right for 54 of 66 concerts (82%)** and the raga is in the top three for 60 (91%). These are the concerts whose raga is one of the app's 42; they cover 31 of them. Bahar was added on the same day after a listener's song in it was misnamed; it brought in two concerts, both named correctly, and changed no other answer from right to wrong. Before Sa was read from the tanpura it was 47 of 64.
  - How the app hears a concert was tuned on every other album. On the 37 concerts from albums not used for that, it is 31 (84%), against 29 before the tanpura and 16 before any tuning. Those albums have been scored after each round of work, so they are not untouched.
  - Sa is found in 99 of 103 concerts (96%), judged by the dataset's own tonic, against 80 before the tanpura. On the albums not used for tuning it is 47 of 49.
  - Given the dataset's pitch tracks and tonic for the same ten minutes, so without the app's own listening, the same engine names 55 of 66 (83%). Matching note sets, the method it replaced, names 34 (52%).
  - The card said "clear" or "likely" for 19 of the 66 and was right each time. For 37 concerts in ragas the app does not know, it still said so 4 times, each time naming another raga.
  - Below a 30% share the card says "No clear raga" and only lists the closest. That limit was chosen on 90-second clips of the tuning half, where names below it were right 10 times in 83. On the 66 concerts it holds back 11 of the 12 wrong names and 7 right ones. For the 37 concerts in unknown ragas it holds back 19; the other 18 still get a wrong name.
  - Misses: Malkauns as Bhimpalasi and as Dhani, Bhimpalasi as Kafi (twice), Abhogi as Deshkar and as Kafi, Bhairav as Bihag, Bihag as Bhairavi, Bilaskhani Todi as Bhairavi, Des as Kedar, Dhani as Pilu, Miyan ki Todi as Shree.
- The same from short clips, measured on 2026-12-24, because a song search only has a preview to go on. The figures may be quoted with these conditions:
  - **From the middle 90 seconds of each concert the top match is right for 47 of 66 (71%)** and in the top three for 58 (88%). On the 37 concerts from albums not used for tuning it is 28 (76%) and 34 (92%). Sa is right in 97 of 103, and in 48 of the 49 from those albums.
  - **On one Apple preview for each of the 42 ragas, the top match was right for 28 (67%)** and in the top three for 34 (81%). Each is the first song in an iTunes search whose title names the raga, so the title is the only proof of the raga. Nothing was tuned on them.
  - The card said "clear" or "likely" for 10 of the 66 concerts and 4 of the 42 previews, and was right each time. It also said so for 4 of the 37 concerts in ragas the app does not know. "No clear raga" held back 11 of the 19 wrong names and 6 right ones on the 66, and 21 of the 37 in unknown ragas.
  - Of 14 iTunes recordings of Bahar, it came first for nine (six of them above the 30% limit) and second for four, behind Miyan Malhar, which has the same notes. Of ten recordings of Miyan Malhar, that raga came first for six, the same as before Bahar was added.
  - One film song was tried, "Sakal Ban" from *Heeramandi*, which is in Bahar: the card says "No clear raga" and lists Bahar first at 25%. One song is not a measurement; film songs as a kind have not been tested.
  - Of eight recordings of Hansadhwani, three were named, three had it in the top three, and two were taken for close relatives (Shuddha Kalyan and Yaman).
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
