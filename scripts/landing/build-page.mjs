// Builds the landing page (index.html) and privacy.html from the baked analysis data in landing/data.
// Every figure on the page is the analyzer's own reading of those recordings; nothing is typed in.
//   node scripts/landing/build-page.mjs
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const data = (slug) => JSON.parse(readFileSync(join(ROOT, 'landing', 'data', `${slug}.json`), 'utf8'));
const summary = JSON.parse(readFileSync(join(ROOT, 'landing', 'data', 'index.json'), 'utf8'));
const CSS = readFileSync(join(HERE, 'page.css'), 'utf8');
const JS = readFileSync(join(HERE, 'page.js'), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pct = (x) => `${Math.round(x * 100)}%`;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

const ode = data('ode-to-joy'), rast = data('rast');
const REPO = 'https://github.com/patelmemail0-sys/music-rec';
const INSTALL = 'curl -fsSL https://raw.githubusercontent.com/patelmemail0-sys/music-rec/claude/music-rec-app/scripts/install-mac.sh | bash';
const SYSTEMS = [['western', 'Western'], ['solfege', 'Solfège'], ['hindustani', 'Sargam'], ['carnatic', 'Carnatic'], ['arabic', 'Maqam'], ['jianpu', 'Jianpu']];
const TRAD = { western: 'Western', hindustani: 'Hindustani', carnatic: 'Carnatic', arabic: 'Arabic / Maqam', 'east-asian': 'East Asian' };

// ---------------------------------------------------------------- pitch names, relative to the recording's keynote
const PC = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const PC_FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const CHROMA = {
  solfege: ['Do', 'Di', 'Re', 'Ri', 'Mi', 'Fa', 'Fi', 'Sol', 'Si', 'La', 'Li', 'Ti'],
  hindustani: ['S', 'r', 'R', 'g', 'G', 'm', 'M', 'P', 'd', 'D', 'n', 'N'],
  carnatic: ['S', 'R1', 'R2', 'G2', 'G3', 'M1', 'M2', 'P', 'D1', 'D2', 'N2', 'N3'],
  jianpu: ['1', '♯1', '2', '♯2', '3', '4', '♯4', '5', '♯5', '6', '♯6', '7'],
};
const MAQAM_NAMES = ['Rast', 'Zirkulah', 'Dukah', 'Kurd', 'Busalik', 'Jaharkah', 'Hijaz', 'Nawa', 'Hisar', 'Husayni', 'Ajam', 'Mahur'];
const TONIC = ode.keys[0].tonicPc, FLATS = ode.keys[0].preferFlats, TONIC_MIDI = 62; // D4: the octave that holds most of the melody
const letter = (pc) => (FLATS ? PC_FLAT : PC)[((pc % 12) + 12) % 12];
const rel = (pc) => (((pc - TONIC) % 12) + 12) % 12;
const pcOf = (name) => { const i = PC.indexOf(name); return i >= 0 ? i : PC_FLAT.indexOf(name); };
/** Six labels for one pitch class, as the window's ladder writes them. */
const labels = (pc, top = false) => ({
  western: letter(pc), arabic: letter(pc),
  solfege: top ? 'Do' : CHROMA.solfege[rel(pc)],
  hindustani: top ? 'Ṡ' : CHROMA.hindustani[rel(pc)],
  carnatic: top ? 'Ṡ' : CHROMA.carnatic[rel(pc)],
  jianpu: top ? '1̇' : CHROMA.jianpu[rel(pc)],
});
/** A chord name in each system: the root follows the system, the suffix stays. */
function chordLabels(name) {
  const m = /^([A-G][♯♭]?)(.*)$/.exec(name);
  if (!m) return Object.fromEntries(SYSTEMS.map(([s]) => [s, name]));
  const pc = pcOf(m[1]), suffix = m[2];
  const l = labels(pc);
  return Object.fromEntries(SYSTEMS.map(([s]) => [s, `${l[s]}${suffix}`]));
}
const dataAttrs = (obj) => Object.entries(obj).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');

// ---------------------------------------------------------------- fragments
/** The window's letter grid: 16 cells a bar, labels at onsets, sustains and rests; chord names above. */
function grid(d, bars, id) {
  const rows = d.measures.slice(0, bars).map((m) => {
    const cells = Array.from({ length: 16 }, () => ({ text: '·', cls: 's' }));
    for (const n of m.notes) {
      for (let t = n.tick; t < n.tick + n.ticks && t < 16; t++) {
        if (n.midi === null) { cells[t] = { text: '·', cls: 's' }; continue; }
        cells[t] = t === n.tick && !n.tiePrev ? { text: n.labels.western, cls: '', labels: n.labels } : { text: '–', cls: 's' };
      }
    }
    const chords = new Map(m.chords.map((c) => [Math.min(15, c.tick), c.name]));
    const head = Array.from({ length: 16 }, (_, t) => { const c = chords.get(t); return `<div class="ch" style="grid-column:${t + 1}"${c ? ` ${dataAttrs(chordLabels(c))}` : ''}>${c ? esc(c) : ''}</div>`; }).join('');
    const body = cells.map((c, t) => `<div class="c ${c.cls}${t % 4 === 0 ? ' b' : ''}${t === 0 ? ' f' : ''}" data-m="${m.index}" data-t="${t}"${c.labels ? ` ${dataAttrs(c.labels)}` : ''}>${esc(c.text)}</div>`).join('');
    return `<div class="m"><div class="num">${m.index + 1}</div><div class="mg">${head}${body}</div></div>`;
  }).join('\n');
  return `<div class="grid" id="${id}" role="img" aria-label="${esc(d.title)}: the first ${bars} bars on a 16th-note grid, chord names above the notes">\n${rows}\n</div>`;
}

/** The ladder: keynote to octave, one rung a semitone, six names a rung. */
function ladder(d) {
  const scale = new Set(d.scales.western.matches[0].degrees.map((c) => c % 1200));
  const rows = [];
  for (let c = 1200; c >= 0; c -= 100) {
    const pc = (TONIC + c / 100) % 12, top = c === 1200;
    const l = labels(pc, top);
    const cls = c === 0 || top ? 't' : scale.has(c) ? 'in' : 'out';
    const maqam = top ? 'Muhayyar' : MAQAM_NAMES[pc];
    const cellsHtml = SYSTEMS.map(([s]) => `<span class="${scale.has(c % 1200) || top ? 'on' : ''}">${esc(s === 'arabic' ? maqam : l[s])}</span>`).join('');
    rows.push(`<div class="rung ${cls}" data-c="${c}" style="top:${((1200 - c) / 100) * 28}px"><i></i>${cellsHtml}</div>`);
  }
  const heads = SYSTEMS.map(([s, name], i) => `<button type="button" data-sys="${s}" class="${i === 0 ? 'on' : ''}">${name}</button>`).join('');
  return `<div class="ladder-block"><div class="cols" aria-label="Notation system"><span></span>${heads}</div><div class="ladder" role="img" aria-label="The ladder of ${esc(d.keys[0].name)}: thirteen rungs from keynote to octave, each named in six systems; the note playing is marked">${rows.join('')}</div></div>`;
}

function waveform(d) {
  const w = d.waveform, n = w.length, max = Math.max(...w) || 1;
  let path = '';
  for (let i = 0; i < n; i++) { const v = (w[i] / max) * 23; path += `M${i + 0.5} ${24 - v}v${Math.max(1, v * 2)}`; }
  return `<svg viewBox="0 0 ${n} 48" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" stroke="rgba(241,242,244,.3)" stroke-width="1"/></svg>`;
}

function heroWindow(d) {
  const k = d.keys[0];
  const relKey = `${letter((TONIC + 9) % 12)} minor`;
  const alts = d.keys.slice(1, 4).map((x) => `<span>${esc(x.name)}</span>`).join('');
  return `<div class="window" aria-label="The analysis window, reading ${esc(d.title)}">
  <div class="w-bar">
    <span class="brand"><span class="mark" aria-hidden="true"></span>Music Rec <span class="sub">Analysis window</span></span>
    <div class="transport">
      <button type="button" class="btn" id="play" aria-label="Play"><svg class="glyph" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path class="g-play" d="M2.5 1.5v9l7.5-4.5z" fill="currentColor"/><path class="g-pause" d="M2 1.5h3v9H2zM7 1.5h3v9H7z" fill="currentColor"/></svg><span>Play</span></button>
      <div class="who"><b>${esc(d.title)}</b><span>${esc(d.by)}, synthesized · ${mmss(d.duration)} · read on this device</span></div>
      <span class="time" id="time">0:00 / ${mmss(d.duration)}</span>
    </div>
    <a class="btn quiet" href="app.html">Open the window</a>
  </div>
  <div class="w-body">
    <div class="sheet">
      <div class="sheet-head"><div><h2>Put a recording on the sheet</h2><div class="sub">An audio file, a live take, or a song found by name. It is read on this device; nothing is uploaded.</div></div></div>
      <div class="tabs" role="list"><span class="on" role="listitem">Upload a file</span><a role="listitem" href="app.html#record">Record live</a><a role="listitem" href="app.html#search">Search a song</a></div>
      <div class="sheet-body">
        <div class="dropzone" role="button" tabindex="0" aria-label="Drop an audio file here or choose one; it opens in the analysis window">
          <input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.webm">
          <b>Drop an audio file here</b>
          <span>MP3, WAV, M4A, OGG or FLAC. It opens in the analysis window and is read there.</span>
          <span class="btn primary" aria-hidden="true">Choose a file</span>
        </div>
        <div class="rule"><h3>${esc(d.title)}, as it plays</h3><span><span id="bar-no">bar 1 of ${d.measures.length}</span> · ${esc(k.name)} · ${d.tempo.bpm} BPM · <span data-sys-name>Western</span></span></div>
        <div class="w-strip">${waveform(d)}<span class="ph" id="ph" aria-hidden="true"></span><span class="now-chord" id="now-chord" aria-live="off"></span></div>
        ${grid(d, 4, 'hero-grid')}
        <p class="note">The lit cell is the note under the playhead; the ladder on the right names it in six systems. Press Play to hear the recording the analyzer read.</p>
      </div>
    </div>
    <aside class="rail" aria-label="Key and ladder">
      <div class="panel">
        <div class="key-name">${esc(k.name)}</div>
        <div class="key-meta">${pct(k.confidence)} confidence · relative ${esc(relKey)} · ${esc(d.best.name)}</div>
        <div class="alt">Also plausible ${alts}</div>
        ${ladder(d)}
        <div class="transpose"><div class="head"><b>Transpose</b><span>as recorded</span></div><div class="slider" aria-hidden="true"><i></i></div><div class="ticks" aria-hidden="true"><span>−12</span><span>−6</span><span>0</span><span>+6</span><span>+12</span></div><p class="muted" style="font-size:.8125rem">In the window the slider moves the key. Letter names and maqam names slide; the relative columns stay.</p></div>
      </div>
    </aside>
  </div>
</div>`;
}

function readingCard(d) {
  const keys = d.keys.slice(0, 4).map((k, i) => `<div class="bar${i === 0 ? ' first' : ''}"><span>${esc(k.name)}</span><div class="track"><i style="width:${Math.round(k.correlation * 100)}%"></i></div><span class="v">${k.correlation.toFixed(2)}</span></div>`).join('');
  const melodyMidis = d.melody.map((n) => n.midi);
  const lo = d.melody.find((n) => n.midi === Math.min(...melodyMidis)).name, hi = d.melody.find((n) => n.midi === Math.max(...melodyMidis)).name;
  const scales = ['western', 'hindustani', 'carnatic', 'arabic', 'east-asian'].map((tr) => { const m = d.scales[tr].matches[0]; return `<tr><td class="muted">${TRAD[tr]}</td><td><b>${esc(m.name)}</b> on ${esc(letter(TONIC))}</td><td class="n">${pct(m.coverage)}</td></tr>`; }).join('');
  const fw = [['Western, harmonic', d.traditionScores.western], ['Indian classical', d.traditionScores.indian], ['East Asian pentatonic', d.traditionScores.eastAsian], ['Arabic, maqam', d.traditionScores.arabic]].sort((a, b) => b[1] - a[1]);
  return `<div class="card">
  <h3>The reading of ${esc(d.title)}</h3>
  <div class="bars" aria-label="Key profile correlation">${keys}</div>
  <table>
    <tbody>
      <tr><td class="muted">Tempo</td><td><b>${d.tempo.bpm} BPM</b>, ${d.tempo.beats} beats in ${d.duration} s, confidence ${pct(d.tempo.confidence)}</td></tr>
      <tr><td class="muted">Tuning</td><td>A4 = <b>${d.tuning.a4Hz} Hz</b>, ${d.tuning.offsetCents >= 0 ? '+' : '−'}${Math.abs(d.tuning.offsetCents)}¢ from A440</td></tr>
      <tr><td class="muted">Chords</td><td><b>${d.chords.length} changes</b>, ${Math.round(d.features.chordChangeRate)} a minute; ${esc(d.chords.filter((c) => c.fn === 'tonic').length)} of them on the tonic</td></tr>
      <tr><td class="muted">Melody</td><td><b>${d.melody.length} notes</b>, ${esc(lo)} to ${esc(hi)}, ${pct(d.features.voicedFraction)} of the time pitched</td></tr>
      <tr><td class="muted">Bass</td><td>${d.bass.length} notes, from ${esc(d.bass[0].name)}</td></tr>
    </tbody>
  </table>
  <table><thead><tr><th>The scale, in every tradition</th><th></th><th class="n">fit</th></tr></thead><tbody>${scales}</tbody></table>
  <div class="bars" aria-label="Musical framework, a heuristic">${fw.map(([n, v], i) => `<div class="bar${i === 0 ? ' first' : ''}"><span>${n}</span><div class="track"><i style="width:${Math.round(v * 100)}%"></i></div><span class="v">${pct(v)}</span></div>`).join('')}</div>
  <p class="muted" style="font-size:.875rem">Framework is a heuristic reading of the audio's surface, not a verdict on the music.</p>
</div>`;
}

function rastSequence(d) {
  const notes = d.melody.slice(0, 12).map((n) => `<span class="${Math.abs(n.cents) >= 30 ? 'q' : ''}">${esc(n.labels.arabic)}${Math.abs(n.cents) >= 30 ? `<small>${n.cents > 0 ? '+' : '−'}${Math.abs(n.cents)}¢</small>` : ''}</span>`).join('');
  const m = d.scales.arabic.matches[0];
  return `<div class="card">
  <h3>${esc(d.title)}: quarter tones, written as quarter tones</h3>
  <div class="seq" role="img" aria-label="The first twelve notes of the taqsim in maqam notation, half-flats marked with their cents">${notes}</div>
  <p class="muted">Pitch is tracked in cents, so the third and seventh of Rast come out as E𝄳 and B𝄳, not as E and B rounded. The scale reads <b>${esc(m.name)}</b> on ${esc(d.keys[0].name.split(' ')[0])}: ${m.degreeLabels.arabic.map(esc).join(' ')}. Quarter-tone energy in this recording: ${pct(d.features.quarterToneIndex)}.</p>
</div>`;
}

function recordingsTable() {
  const rows = summary.map((t) => `<tr><td>${esc(t.title)}</td><td>${esc(t.key)}</td><td>${esc(t.best.replace(/\s*\(Mela \d+\)$/, ''))}</td><td>${esc(t.h)}</td><td>${esc(t.c.replace(/\s*\(Mela (\d+)\)$/, ' · $1'))}</td><td>${esc(t.a)}</td><td class="n">${t.chords}</td><td class="n${t.qt >= 0.05 ? ' qt' : ''}">${t.qt >= 0.05 ? pct(t.qt) : '–'}</td></tr>`).join('\n');
  return `<div class="table-scroll"><table class="recordings-table">
  <thead><tr><th>Recording</th><th>Key</th><th>Best fit</th><th>Hindustani</th><th>Carnatic (mela)</th><th>Maqam</th><th class="n">Chords</th><th class="n">Quarter tones</th></tr></thead>
  <tbody>${rows}</tbody>
</table></div><p class="scroll-hint">On a narrow screen the table scrolls sideways for the Carnatic, maqam and chord columns.</p>`;
}

function keysTable(d) {
  const rows = d.transpositions.map((t) => `<tr class="${t.semis === 0 ? 'on' : ''}"><td class="n">${t.semis > 0 ? '+' : ''}${t.semis}</td><td>${esc(t.name)}</td><td>${t.firstNotes.slice(0, 6).map(esc).join(' ')}</td></tr>`).join('\n');
  return `<table class="keys-table"><thead><tr><th class="n">Semitones</th><th>Key</th><th>First six notes of the melody</th></tr></thead><tbody>${rows}</tbody></table>`;
}

const MR = JSON.stringify({
  dur: ode.duration, tonic: TONIC_MIDI,
  melody: ode.melody.map((n) => [n.start, n.end, n.midi]),
  measures: ode.measures.map((m) => [m.start, m.end]),
  chords: ode.chords.map((c) => [c.start, c.end, c.name]),
});

// ---------------------------------------------------------------- the page
const head = (title, description, extra = '') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#1d2127">
${extra}<link rel="preload" href="fonts/besley-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/libre-franklin-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>
${CSS}
</style>
</head>`;

const top = (home) => `<header class="top">
  <div class="wrap">
    <a class="skip" href="#main">Skip to content</a>
    <a class="brand" href="${home ? '#main' : 'index.html'}"><span class="mark" aria-hidden="true"></span>Music Rec</a>
    <nav aria-label="Main">
      <a href="${home ? '' : 'index.html'}#reading">How it reads</a>
      <a href="${home ? '' : 'index.html'}#notations">Six notations</a>
      <a href="${home ? '' : 'index.html'}#recordings">Recordings</a>
      <a href="${home ? '' : 'index.html'}#transpose">Transpose</a>
      <a href="${home ? '' : 'index.html'}#private">Private</a>
      <a href="${home ? '' : 'index.html'}#questions">Questions</a>
    </nav>
    <div class="actions">
      <span class="priv"><b>Read on your device,</b> with no account.</span>
      <a class="btn quiet" href="${home ? '' : 'index.html'}#install">Install the Mac app</a>
      <a class="btn primary" href="app.html">Open the analysis window</a>
    </div>
  </div>
</header>`;

const footer = `<footer>
  <div class="wrap">
    <span>&copy; 2026 Music Rec · The figures on these pages are the analyzer's own readings of synthesized renderings of public-domain tunes and of raga and maqam phrases.</span>
    <nav aria-label="Footer"><a href="privacy.html">Privacy</a><a href="${REPO}">Source on GitHub</a><a href="app.html">Analysis window</a></nav>
  </div>
</footer>`;

const page = `${head('Music Rec: hear a recording, read it in your notation', 'Music Rec finds the key, chords and melody of a recording and writes the same notes as staff, sargam, maqam names, solfège or jianpu. Read on your device; nothing is uploaded.')}
<body>
${top(true)}
<main id="main">
  <section class="hero wrap" aria-labelledby="hero-h">
    <div class="hero-row">
      <div>
        <h1 id="hero-h">Hear a recording. Read it in your notation.</h1>
        <p class="lede">Music Rec finds the key, chords and melody of a recording, then writes the same notes as staff, sargam, maqam names, solfège or jianpu. <b>The window below is the real thing</b>, reading ${esc(ode.title)} as it plays. Yours is read the same way, on this device.</p>
      </div>
      <p class="proof"><b>Nothing on this page is typed in.</b> Every key, chord, note and percentage is the analyzer's own reading of a synthesized ${esc(ode.title)}.</p>
    </div>
    ${heroWindow(ode)}
    <div class="hero-foot">
      <span><b>Read on this device.</b> Audio files and live takes never leave it; only a song search by name goes out, and there is no account to make.</span>
      <span style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn primary big" href="app.html">Open the analysis window</a><a class="btn quiet big" href="#install">Install the Mac app</a></span>
    </div>
  </section>

  <section class="section wrap" id="reading" aria-labelledby="reading-h">
    <div class="head"><h2 id="reading-h">How it reads a recording</h2><p>Four readings, in order: the key, the tempo and tuning, the chords, then the tune and the bass. Each is written as the analyzer found it, with the alternatives it weighed.</p></div>
    <div class="two">
      <div class="prose">
        <h3>The key, by profile</h3>
        <p>The recording's pitch content is compared with the profile of every major and minor key. ${esc(ode.title)} correlates best with <b>${esc(ode.keys[0].name)}</b> (${ode.keys[0].correlation.toFixed(2)}), then ${esc(ode.keys[1].name)} (${ode.keys[1].correlation.toFixed(2)}). The window shows the runners-up, and one click makes any of them the keynote.</p>
        <h3>Chords, by template</h3>
        <p>Chords are matched on tuning-corrected chroma, beat by beat, and named in the key: ${esc(ode.chords[0].name)} is ${esc(ode.chords[0].roman)}, ${esc(ode.chords.find((c) => c.roman === 'V7')?.name ?? 'A7')} is V7. The timeline is one block a chord; clicking a block plays from there.</p>
        <h3>The tune and the bass</h3>
        <p>The melody is the predominant pitch, tracked in cents so quarter tones survive; the bass line comes from the low end. Both are quantized to a 16th-note grid at the detected tempo and written out bar by bar, then relabelled in whichever system you pick on the ladder.</p>
        <p>A full mix is transcribed approximately: voices and instruments are not separated, so what comes out is a starting point, not a final score. The Details tab says exactly how each figure was found.</p>
      </div>
      ${readingCard(ode)}
    </div>
  </section>

  <section class="section wrap systems" id="notations" aria-labelledby="notations-h">
    <div class="head"><h2 id="notations-h">Six names for every note</h2><p>One reading, six notations. The ladder's columns are the notation systems; pick one and every bar on the page rewrites itself. Relative systems move with the keynote, fixed ones stay put.</p></div>
    <div class="tabs" role="tablist" aria-label="Notation system">${SYSTEMS.map(([s, name], i) => `<button type="button" role="tab" data-sys="${s}" aria-selected="${i === 0}">${name}</button>`).join('')}</div>
    ${grid(ode, 8, 'all-grid')}
    <p class="muted" style="margin-top:12px;font-size:.875rem">– sustain · rest · chord names above the bar, roots in the chosen system · the lit cell follows the playhead of the window above.</p>
    <div class="two" style="margin-top:28px">
      ${rastSequence(rast)}
      <div class="prose">
        <h3>Where the systems differ</h3>
        <p><b>Western</b> and <b>maqam</b> names are fixed to pitch: transpose the recording and they change. <b>Solfège, sargam, Carnatic and jianpu</b> are relative to the keynote: the tune reads the same in every key, which is why singers learn it that way.</p>
        <p>Carnatic names carry the mela: ${esc(ode.title)} on ${esc(letter(TONIC))} is ${esc(ode.scales.carnatic.matches[0].name)}; Hindustani gives ${esc(ode.scales.hindustani.matches[0].name)}; the maqam world calls the same scale ${esc(ode.scales.arabic.matches[0].name)}. The window lists the best match in each tradition and the runners-up, scored by how much of the recording's pitch energy sits on the scale.</p>
        <p>Staff notation is written for the Western system: key signature, clef, ties and chord symbols, in treble for the melody and bass clef for the bass line.</p>
      </div>
    </div>
  </section>

  <section class="section wrap recordings" id="recordings" aria-labelledby="recordings-h">
    <div class="head"><h2 id="recordings-h">Eleven recordings, read the same way</h2><p>Public-domain tunes, two raga alaps and two maqam taqsims, each synthesized and read by the analyzer. The scale is named in three traditions; the last column is how much of the pitch energy fell between the piano's keys.</p></div>
    ${recordingsTable()}
  </section>

  <section class="section wrap" id="transpose" aria-labelledby="transpose-h">
    <div class="head"><h2 id="transpose-h">Transpose, and everything follows</h2><p>Slide the keynote up or down twelve semitones. Notation, chord names, the keyboard, the circle of fifths and the synth playback all move with it; the relative names stay where they were.</p></div>
    <div class="two">
      <div class="prose">
        <p><b>Keynote to C</b> and <b>Keynote to A</b> put the recording where most people read from. The transpose tab shows the two scales on a keyboard, the move on the circle of fifths and the melody's range against bass, tenor, alto and soprano.</p>
        <p><b>Hear it</b> plays the transcription with a synth, transposed, melody, bass and chords on or off; the recording itself can be pitch-shifted as it plays, speed and all.</p>
      </div>
      <div class="card"><h3>${esc(ode.title)}, recorded in ${esc(ode.keys[0].name)}</h3>${keysTable(ode)}</div>
    </div>
  </section>

  <section class="statement" id="private" aria-labelledby="private-h">
    <div class="wrap">
      <h2 id="private-h">Everything is read on this device.</h2>
      <div class="points">
        <div><h3>Your audio stays here</h3><p>Files you drop in and phrases you record are decoded and analysed in your browser, in a worker. Nothing is uploaded and nothing is kept once you close the page.</p></div>
        <div><h3>One optional request</h3><p>Searching a song by name sends the words you typed to Apple's public catalogue and plays its 30-second preview. No search, no request.</p></div>
        <div><h3>No account, no cookies, no analytics</h3><p>There is nothing to sign in to. The pages set no cookies and run no analytics or advertising code. <a href="privacy.html">The privacy page</a> says the rest.</p></div>
      </div>
      <div class="install" id="install">
        <div><h3 style="font-family:var(--display);font-size:1.25rem">The Mac app</h3><p class="muted" style="margin-top:6px">The same window as a desktop app, served from your own computer, in the Dock and Launchpad. It asks macOS for the microphone only when you record.</p></div>
        <div class="prose">
          <p>Install or update it from Terminal with one line:</p>
          <pre>${esc(INSTALL)}</pre>
          <p>The script builds the app and a disk image from <a href="${REPO}">the source on GitHub</a>; nothing is downloaded from anywhere else.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section wrap" id="questions" aria-labelledby="questions-h">
    <div class="head"><h2 id="questions-h">Questions</h2></div>
    <div class="faq">
      <div><h3>Which audio can I drop in?</h3><p>MP3, WAV, M4A, OGG or FLAC, a microphone take, or a song found by name. Long files are read up to ten minutes in.</p></div>
      <div><h3>Do my audio files get uploaded?</h3><p>No. Analysis runs in your browser; only a song search by name goes to Apple's catalogue.</p></div>
      <div><h3>Can the notation show quarter tones?</h3><p>Yes. Pitch is tracked in cents and the maqam system writes the nearest quarter tone, with the cents shown.</p></div>
      <div><h3>Which notation systems does it write?</h3><p>Western staff and letters, Hindustani and Carnatic sargam, Arabic maqam names, solfège and jianpu.</p></div>
      <div><h3>Does it know all 72 melakartas?</h3><p>Yes, with janya scales, the Hindustani thaats and common ragas, the maqamat and the Western modes: ${summary.length} recordings here were scored against all of them.</p></div>
      <div><h3>How accurate is it on a full mix?</h3><p>Approximate. Key and tempo are reliable; chords are good on harmonic music; the melody follows the loudest line. A single voice or instrument transcribes best.</p></div>
    </div>
  </section>

  <section class="closing wrap" aria-labelledby="closing-h">
    <h2 id="closing-h">Put your recording on the sheet</h2>
    <p>Free, in the browser or as a Mac app, and read entirely on your device.</p>
    <a class="btn primary big" href="app.html">Open the analysis window</a>
  </section>
</main>
${footer}
<audio id="ode" src="tunes/ode-to-joy.mp3" preload="none"></audio>
<script>window.MR = ${MR};</script>
<script>
${JS}
</script>
</body>
</html>
`;
writeFileSync(join(ROOT, 'index.html'), page);

const privacy = `${head('Music Rec: privacy', 'What Music Rec does with your audio: nothing leaves your device except a song search by name.', '<meta name="robots" content="noindex">\n')}
<body>
${top(false)}
<main id="main" class="wrap" style="padding-top:40px">
  <div class="two">
    <div><h1>Privacy</h1><p class="muted" style="margin-top:10px;font-size:1.0625rem">What happens to a recording you analyse.</p></div>
    <div class="faq" style="grid-template-columns:minmax(0,1fr)">
      <div><h2>Your audio stays on your device</h2><p>Files you drop in and phrases you record are decoded and analysed in your browser, in a worker. Nothing is uploaded and nothing is stored once you close the page. A file dropped on the home page is passed to the analysis window through your browser's own storage and removed as soon as it is read.</p></div>
      <div><h2>One request leaves the page</h2><p>Searching a song by name sends your search words to Apple's iTunes Search API and plays back its 30-second preview. No search, no request.</p></div>
      <div><h2>No accounts, cookies or analytics</h2><p>Music Rec sets no cookies, keeps no account and runs no analytics or advertising code. The fonts are served with the pages, not from a font service.</p></div>
      <div><h2>The figures on the home page</h2><p>Every key, chord, scale and harmonic shown there is Music Rec's own reading of a synthesized rendering of a public-domain tune or a raga or maqam phrase. The recording you can play there is that rendering.</p></div>
      <div><h2>The Mac app</h2><p>The desktop app serves the same pages from your own computer and asks macOS for the microphone only when you record.</p></div>
    </div>
  </div>
</main>
${footer}
</body>
</html>
`;
writeFileSync(join(ROOT, 'privacy.html'), privacy);

// After `vite build` the pages go into dist beside the app; share.jpg rides along.
const DIST = join(ROOT, 'dist');
if (existsSync(join(DIST, 'app.html'))) {
  writeFileSync(join(DIST, 'index.html'), page);
  writeFileSync(join(DIST, 'privacy.html'), privacy);
  for (const f of ['share.jpg']) if (existsSync(join(ROOT, f))) copyFileSync(join(ROOT, f), join(DIST, f));
}
console.log(`index.html ${page.length} bytes, privacy.html ${privacy.length} bytes${existsSync(join(DIST, 'index.html')) ? ', copied to dist' : ''}`);
