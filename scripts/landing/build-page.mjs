// Builds the landing page (index.html) and privacy.html from the dealt plan and the baked analysis data
// in landing/data. Every number on the page is read from that data.
//   node scripts/landing/build-page.mjs
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tonicIndex } from './tonic.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const data = (slug) => JSON.parse(readFileSync(join(ROOT, 'landing', 'data', `${slug}.json`), 'utf8'));
const summary = JSON.parse(readFileSync(join(ROOT, 'landing', 'data', 'index.json'), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pct = (x) => `${Math.round(x * 100)}%`;
const secs = (s) => `${Math.round(s)} s`;

const ode = data('ode-to-joy'), bhup = data('bhupali'), rast = data('rast'), sak = data('sakura');
const SCALE_COUNT = 152;           // ALL_SCALES.length in src/theory/scales.ts
const SYSTEM_COUNT = 6;            // NOTATION_SYSTEMS in src/theory/notation.ts
const SYS_NAME = { western: 'Western', solfege: 'Solfège', hindustani: 'Sargam', carnatic: 'Carnatic', arabic: 'Maqam', jianpu: 'Jianpu' };
const TRAD = { western: 'Western', hindustani: 'Hindustani', carnatic: 'Carnatic', arabic: 'Arabic', 'east-asian': 'East Asian' };

const ARROW = '<svg class="m-arrow" viewBox="0 0 12 12" aria-hidden="true"><path class="m-arrow__stem" d="M1 6h8"/><path class="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5"/></svg>';
const CHEV = '<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LOGO = '<span class="mark" data-mark="stack" aria-hidden="true"></span>Music Rec';

// ---------------------------------------------------------------- fragments (page UI on the kit's tokens)
/** Measures as a 16th-note grid: chord names over the bar, notes placed by tick. */
function score(d, sys, bars, flip) {
  return d.measures.slice(0, bars).map((m) => {
    // a chord whose label would run under the next one (under four ticks apart) loses its numeral
    const chords = m.chords.map((c, i, all) => `<span class="mr-ch" style="left:${(c.tick / 16 * 100).toFixed(2)}%">${esc(c.name)}${all[i + 1] && all[i + 1].tick - c.tick < 4 ? '' : ` <small>${esc(c.roman)}</small>`}</span>`).join('');
    const notes = m.notes.map((n) => {
      if (n.midi === null) return `<span class="mr-n mr-n--rest" style="grid-column:${n.tick + 1} / span ${n.ticks}"></span>`;
      const cls = `mr-n${n.tiePrev ? ' is-tp' : ''}${n.tieNext ? ' is-tn' : ''}`;
      const lab = flip ? `<span class="l l-a">${esc(n.labels[sys])}</span><span class="l l-b">${esc(n.labels[flip])}</span>` : esc(n.labels[sys]);
      return `<span class="${cls}" style="grid-column:${n.tick + 1} / span ${n.ticks}">${lab}</span>`;
    }).join('');
    return `<div class="mr-m"><span class="mr-m__no">${m.index + 1}</span><div class="mr-m__ch">${chords}</div><div class="mr-m__g">${notes}</div></div>`;
  }).join('');
}

function heroWindow(d) {
  const keys = d.keys.slice(0, 3).map((k, i) => `<li${i === 0 ? ' class="is-on"' : ''}><span>${esc(k.name)}</span><i style="--v:${k.correlation.toFixed(3)}"></i><b>${k.correlation.toFixed(2)}</b></li>`).join('');
  return `<div class="ui ui-panel ui-win mr-win" role="img" aria-label="The Music Rec window analysing Ode to Joy: D major at 100 BPM, the melody on a 16th-note grid under its chords, a playhead moving across four bars">
  <div class="ui-win__bar"><span class="ui-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="ui-win__crumb">Recordings <i>/</i> <b>${esc(d.title)}</b></span><span class="ui-spacer"></span><span class="ui-chip ui-chip--accent">${esc(d.keys[0].name)}</span><span class="ui-chip ui-chip--plain">${d.tempo.bpm} BPM</span><span class="ui-chip ui-chip--plain">A4 ${d.tuning.a4Hz} Hz</span></div>
  <div class="mr-win__body">
    <div class="mr-side"><p class="mr-label">Key, by profile correlation</p><ul class="mr-keys">${keys}</ul><p class="mr-label">Scale</p><p class="mr-fact">${esc(d.best.name)}<small>${pct(d.best.coverage)} of the notes on it</small></p><p class="mr-label">Tempo</p><p class="mr-fact">${d.tempo.bpm} BPM<small>${d.tempo.beats} beats in ${d.duration} s</small></p></div>
    <div class="mr-score"><div class="mr-sysrow"><span class="ui-chip ui-chip--ink">Western</span><span class="ui-chip ui-chip--plain">Sargam</span><span class="ui-chip ui-chip--plain">Carnatic</span><span class="ui-chip ui-chip--plain">Maqam</span><span class="ui-chip ui-chip--plain">Solfège</span><span class="ui-chip ui-chip--plain">Jianpu</span></div><div class="mr-sheet">${score(d, 'western', 4)}<span class="mr-play" aria-hidden="true"></span></div></div>
  </div>
</div>`;
}

function listPane() {
  const tones = [1, 2, 3, 4, 5];
  const rows = summary.map((t, i) => {
    const d = data(t.slug);
    const ini = t.title.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
    const phrase = /alap|taqsim/.test(t.title);
    const trad = /Maqam/.test(t.title) ? 'arabic' : 'hindustani';
    const sub = phrase ? `${d.keys[0].name} · ${d.scales[trad].matches[0].name}` : `${d.keys[0].name} · ${d.tempo.bpm} BPM`;
    const last = i === summary.length - 1;
    return `<li class="ui-win__row${i === 0 ? ' is-sel' : ''}" data-row><span class="ui-avatar" data-tone="${tones[i % 5]}">${ini}</span><span class="ui-win__who">${esc(t.title)}</span><span class="ui-win__sub">${esc(sub)}</span><span class="ui-win__st${last ? '' : ' is-done'}" data-st>${last ? 'Queued' : 'Notated'}</span><span class="ui-win__age">${secs(d.duration)}</span></li>`;
  }).join('\n        ');
  return `<div class="ui ui-panel ui-win" aria-hidden="true">
  <div class="ui-win__bar"><span class="ui-dots"><i></i><i></i><i></i></span><span class="ui-win__crumb">Music Rec <i>/</i> <b>Recordings</b></span><span class="ui-spacer"></span><span class="ui-win__search"><svg class="ui-icon" viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg><span class="ui-win__ph">Search</span><span class="ui-kbd">/</span></span></div>
  <div class="ui-win__body">
    <nav class="ui-win__side">
      <span class="ui-win__nav is-on"><svg class="ui-icon" viewBox="0 0 16 16"><path d="M2.5 9h3l1 1.5h3l1-1.5h3"/><path d="M2.5 9 4 3.5h8L13.5 9v3.5h-11z"/></svg>Recordings<em>${summary.length}</em></span>
      <span class="ui-win__nav"><svg class="ui-icon" viewBox="0 0 16 16"><path d="m3.5 8.4 2.8 2.8 6.2-6.4"/></svg>Notated<em>${summary.length - 1}</em></span>
      <span class="ui-win__nav"><svg class="ui-icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/></svg>Queued<em>1</em></span>
      <span class="ui-win__label">Systems</span>
      <span class="ui-win__nav"><span class="ui-win__hash">#</span>Western</span>
      <span class="ui-win__nav"><span class="ui-win__hash">#</span>Sargam</span>
      <span class="ui-win__nav"><span class="ui-win__hash">#</span>Maqam</span>
    </nav>
    <div class="ui-win__main">
      <div class="ui-win__cols"><span>Recording</span><span>Key</span><span>Status</span><span>Length</span></div>
      <ul class="ui-win__rows">
        ${rows}
      </ul>
    </div>
  </div>
</div>`;
}

function openPane(d) {
  return `<div class="ui ui-panel mr-open" aria-hidden="true">
  <div class="ui-head"><span class="ui-title">${esc(d.title)}</span><span class="ui-meta">${esc(d.keys[0].name)} · ${d.tempo.bpm} BPM · ${d.duration} s · A4 ${d.tuning.a4Hz} Hz</span><span class="ui-spacer"></span><span class="ui-chip ui-chip--accent">Notated</span></div>
  <div class="mr-sysrow mr-sysrow--flip"><span class="ui-chip ui-chip--ink l-a">Western</span><span class="ui-chip ui-chip--ink l-b">Sargam</span><span class="ui-chip ui-chip--plain">Carnatic</span><span class="ui-chip ui-chip--plain">Maqam</span><span class="ui-chip ui-chip--plain">Solfège</span><span class="ui-chip ui-chip--plain">Jianpu</span><span class="ui-spacer"></span><span class="ui-meta">Sa = ${esc(d.pitchClassLabels.western[tonicIndex(d)])}</span></div>
  <div class="mr-sheet mr-sheet--wide">${score(d, 'western', 8, 'hindustani')}</div>
</div>`;
}

function chordsCard(d) {
  const first = d.chords.slice(0, 8);
  const blocks = first.map((c) => `<span class="mr-cb"><b>${esc(c.name)}</b><small>${esc(c.roman)}</small></span>`).join('');
  return `<div class="ui ui-panel mr-chords" aria-hidden="true">
  <div class="ui-head"><span class="ui-title">Chords</span><span class="ui-meta">${d.chords.length} changes, ${Math.round(d.features.chordChangeRate)} a minute</span><span class="ui-spacer"></span><span class="ui-chip ui-chip--accent">${esc(d.keys[0].name)}</span></div>
  <div class="mr-cstrip">${blocks}<span class="mr-now" aria-hidden="true"></span></div>
  <ul class="mr-keys mr-keys--pad">${d.keys.slice(0, 3).map((k, i) => `<li${i === 0 ? ' class="is-on"' : ''}><span>${esc(k.name)}</span><i style="--v:${k.correlation.toFixed(3)}"></i><b>${k.correlation.toFixed(2)}</b></li>`).join('')}</ul>
</div>`;
}

function scalesCard(d) {
  const rows = [];
  for (const tr of ['western', 'hindustani', 'carnatic', 'arabic', 'east-asian']) {
    if (tr === 'east-asian') continue;
    const ms = d.scales[tr].matches.slice(0, 1);
    for (const m of ms) rows.push(`<li><span class="mr-tr">${TRAD[tr]}</span><span class="mr-sc">${esc(m.name.replace(/\s*\(Mela \d+\)$/, ''))}</span><i style="--v:${m.coverage.toFixed(3)}"></i><b>${pct(m.coverage)}</b></li>`);
  }
  return `<div class="ui ui-panel mr-scales" aria-hidden="true">
  <div class="ui-head"><span class="ui-title">Scale matches</span><span class="ui-meta">${SCALE_COUNT} scales scored</span></div>
  <ul class="mr-list">${rows.join('')}</ul>
</div>`;
}

function harmonicsCard(d) {
  const rows = d.harmonics.partials.filter((p) => [1, 2, 3, 5].includes(p.n)).map((p) => `<li><span class="mr-pn">${p.n}</span><span class="mr-sc">${esc(p.name)} <small>${esc(p.interval)}</small></span><i style="--v:${p.energy.toFixed(3)}"></i><b>${p.centsOff === 0 ? '0¢' : `${p.centsOff > 0 ? '+' : '−'}${Math.abs(p.centsOff)}¢`}</b></li>`).join('');
  return `<div class="ui ui-panel mr-harm" aria-hidden="true">
  <div class="ui-head"><span class="ui-title">Harmonic series</span><span class="ui-meta">on ${esc(d.harmonics.f0Name)}, ${d.harmonics.f0} Hz</span></div>
  <ul class="mr-list mr-list--harm">${rows}</ul>
</div>`;
}

function transposeCard(d) {
  const from = d.transpositions.find((t) => t.semis === 0), to = d.transpositions.find((t) => t.semis === -5);
  const sargam = d.melody.slice(0, 8).map((n) => n.labels.hindustani);
  const row = (label, notes, cls = '') => `<div class="mr-trow${cls}"><span class="mr-tl">${esc(label)}</span>${notes.map((n) => `<span>${esc(n)}</span>`).join('')}</div>`;
  return `<div class="ui ui-panel mr-trans" aria-hidden="true">
  <div class="ui-head"><span class="ui-title">Transpose</span><span class="ui-meta">${esc(from.name)} to ${esc(to.name)}, ${to.semis} semitones</span></div>
  <div class="mr-tgrid">${row(from.name, from.firstNotes)}${row(to.name, to.firstNotes, ' is-on')}${row('Sargam', sargam, ' is-mute')}</div>
</div>`;
}

/** A tab screen: the recording's first notes as a sequence labelled in one system, over its degree ladder. */
const SYS_TRAD = { hindustani: 'hindustani', arabic: 'arabic', solfege: 'western', jianpu: 'east-asian', western: 'western', carnatic: 'carnatic' };
function sheet(d, sys, title) {
  const notes = d.melody.slice(0, 24);
  const m = d.scales[SYS_TRAD[sys]].matches[0];
  const scaleRow = `<div class="mr-scale"><span class="mr-label">Scale</span><b>${esc(m.name)}</b><span class="mr-degs">${m.degreeLabels[sys].map(esc).join(' ')}</span><span class="ui-chip ui-chip--plain">${pct(m.coverage)} of the notes</span></div>`;
  const tiles = notes.map((n) => `<span class="mr-t" style="--w:${Math.max(1, Math.min(4, Math.round((n.end - n.start) / 0.3)))}">${esc(n.labels[sys])}${sys === 'arabic' && Math.abs(n.cents) >= 30 ? `<small>${n.cents > 0 ? '+' : '−'}${Math.abs(n.cents)}¢</small>` : ''}</span>`).join('');
  const tonic = tonicIndex(d);
  const ladder = d.pitchClassLabels[sys].map((l, i) => `<span${i === tonic ? ' class="is-tonic"' : ''}>${esc(l)}</span>`).join('');
  const best = d.best;
  return `<div class="ui ui-panel mr-sheetcard" aria-hidden="true">
  <div class="ui-head"><span class="ui-title">${esc(d.title)}</span><span class="ui-meta">${esc(d.keys[0].name)} · ${esc(best.name)}</span><span class="ui-spacer"></span><span class="ui-chip ui-chip--accent">${esc(title)}</span></div>
  <div class="mr-ladder"><span class="mr-label">Degrees</span>${ladder}</div>
  <div class="mr-seq">${tiles}</div>
  ${scaleRow}
</div>`;
}

function keyTable(d) {
  const rows = d.transpositions.map((t) => `<li${t.semis === 0 ? ' class="is-on"' : ''}><span class="mr-semi">${t.semis > 0 ? '+' : ''}${t.semis}</span><span class="mr-sc">${esc(t.name)}</span><span class="mr-notes">${t.firstNotes.slice(0, 6).map(esc).join(' ')}</span></li>`).join('');
  return `<div class="ui ui-panel mr-keytable" aria-hidden="true">
  <div class="ui-head"><span class="ui-title">${esc(d.title)}</span><span class="ui-meta">recorded in ${esc(d.keys[0].name)}</span></div>
  <div class="mr-cols"><span>Semitones</span><span>Key</span><span>First six notes</span></div>
  <ul class="mr-list mr-list--keys">${rows}</ul>
</div>`;
}

function inputPanel() {
  const files = summary.slice(0, 5).map((t) => { const d = data(t.slug); return `<li><span class="mr-file"><svg class="ui-icon" viewBox="0 0 16 16"><path d="M4 2.5h5l3 3v8H4z"/><path d="M9 2.5v3h3"/></svg>${esc(t.slug)}.wav</span><span class="mr-dur">${secs(d.duration)}</span><span class="ui-chip ui-chip--plain">Notated</span></li>`; }).join('');
  return `<div class="ui ui-panel mr-input" aria-hidden="true">
  <div class="ui-head"><span class="ui-title">New analysis</span><span class="ui-spacer"></span><span class="ui-chip ui-chip--ink">Upload</span><span class="ui-chip ui-chip--plain">Record</span><span class="ui-chip ui-chip--plain">Search</span></div>
  <div class="mr-drop"><b>Drop audio here</b><span>MP3, WAV, M4A, OGG or FLAC</span><span class="ui-btn ui-btn--ghost ui-btn--sm">Choose a file</span></div>
  <ul class="mr-files">${files}</ul>
</div>`;
}

// ---------------------------------------------------------------- the page
const HEAD = `<!doctype html>
<html lang="en" data-type="software" data-radius="soft" data-ground="sage" data-buttons="solid" data-motion>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Music Rec: music notation from any recording</title>
<meta name="description" content="Drop in a song or record a phrase. Music Rec finds the key, chords and melody, writes the staff and relabels the same notes as sargam, maqam names, solfège or jianpu.">
<meta property="og:type" content="website">
<meta property="og:title" content="Music Rec: music notation from any recording">
<meta property="og:description" content="Key, chords and melody from any audio, written as staff notation and relabelled in six systems.">
<meta property="og:image" content="share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#0a0a0b">
<!-- <link rel="canonical" href="https://[the client's domain]/"> -->
<meta name="site-kind" content="software">
<meta name="page-type" content="software">
<link rel="preload" href="fonts/Geist-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/SpaceGrotesk-Variable-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face { font-family: "Geist"; src: url("fonts/Geist-Variable.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: "Geist Mono"; src: url("fonts/GeistMono-Variable.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: "Space Grotesk"; src: url("fonts/SpaceGrotesk-Variable-latin.woff2") format("woff2"); font-weight: 300 700; font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: "Space Grotesk"; src: url("fonts/SpaceGrotesk-Variable-latin-ext.woff2") format("woff2"); font-weight: 300 700; font-display: swap; unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
</style>
<link rel="stylesheet" href="assets/system.css">
<link rel="stylesheet" href="assets/ui/cards.css">
<link rel="stylesheet" href="assets/motion/motion.css">
<link rel="stylesheet" href="assets/backgrounds/backgrounds.css">
<link rel="stylesheet" href="assets/layout/layout.css">
<link rel="stylesheet" href="assets/icons/icon.css">
<style>
:root {
  --p-bg: #0a0a0b; --p-surface: #232328; --p-ink: #ededee; --p-muted: #9a9aa1;
  --p-accent: #8da37f; --p-accent-ink: #0d120b; --p-action: #8da37f; --p-action-ink: #0d120b;
  --p-inv-bg: #141a12; --p-inv-surface: #1f2a1c; --p-inv-ink: #ededee; --p-inv-muted: #a3ad9c;
  --p-inv-accent: #c9d9bf; --p-inv-accent-ink: #0d120b; --p-inv-action: #ededee; --p-inv-action-ink: #0d120b;
  --font-display: "Space Grotesk", "Geist", system-ui, sans-serif; --font-text: "Geist", system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 500; --display-tracking: -0.035em; --display-tracking-xl: -0.045em; --ly-scale: 1;
}
</style>
<link rel="stylesheet" href="assets/ui/base.css">
<link rel="stylesheet" href="assets/ui/window/fragment.css">
<script>document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)</script>
<script src="assets/backgrounds/backgrounds.js"></script>
<script>document.documentElement.classList.add('mo-js');setTimeout(()=>document.documentElement.classList.add('mo-safe'),2500)</script>
<link rel="modulepreload" href="assets/moments/moments.js">
<link rel="modulepreload" href="assets/moments/lib.js">
<link rel="modulepreload" href="assets/moments/liquid-type/moment.js">
<style>
/* ---- the page's own UI: Music Rec's score grid and lists, on the kit's tokens (all words 13px and up) */
.ui .mr-label { font-size: 13px; line-height: 16px; color: var(--u-muted); margin: 0; }
.ui .mr-fact { font-size: 13px; line-height: 18px; font-weight: 500; color: var(--u-ink); margin: 0; display: grid; gap: 2px; }
.ui .mr-fact small { font-size: 13px; font-weight: 400; color: var(--u-muted); }
.mr-keys { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.mr-keys li { display: grid; grid-template-columns: minmax(0, 1fr) 72px 32px; align-items: center; gap: 8px; font-size: 13px; line-height: 16px; color: var(--u-muted); }
.mr-keys li.is-on { color: var(--u-ink); font-weight: 500; }
.mr-keys i { height: 6px; border-radius: 3px; background: var(--u-fill-2); position: relative; overflow: hidden; }
.mr-keys i::after { content: ""; position: absolute; inset: 0; width: calc(var(--v) * 100%); background: var(--u-accent); border-radius: 3px; }
.mr-keys li:not(.is-on) i::after { background: var(--u-fill-3); }
.mr-keys b { font-weight: 500; text-align: right; font-variant-numeric: tabular-nums; }
.mr-keys--pad { padding: 12px 16px 16px; }
/* the window in the hero: the facts beside four bars of the grid */
.mr-win { width: 100%; }
.mr-win__body { display: grid; grid-template-columns: 196px minmax(0, 1fr); }
.mr-side { display: grid; gap: 6px; align-content: start; padding: 16px; border-right: 1px solid var(--u-line); }
.mr-side .mr-label { margin-top: 10px; }
.mr-side .mr-label:first-child { margin-top: 0; }
.mr-score { min-width: 0; }
.mr-sysrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 10px 16px; border-bottom: 1px solid var(--u-line); white-space: nowrap; }
.mr-sheet { position: relative; padding: 12px 16px 16px; display: grid; gap: 10px; }
.mr-m { display: grid; grid-template-columns: 20px minmax(0, 1fr); grid-template-rows: 18px 30px; column-gap: 8px; }
.mr-m__no { grid-row: 1 / 3; align-self: end; font-size: 13px; line-height: 16px; color: var(--u-muted); font-variant-numeric: tabular-nums; }
.mr-m__ch { position: relative; height: 18px; }
.mr-ch { position: absolute; top: 0; font-size: 13px; line-height: 16px; font-weight: 500; color: var(--u-ink); white-space: nowrap; }
.mr-ch small { font-size: 13px; font-weight: 400; color: var(--u-muted); }
.mr-m__g { display: grid; grid-template-columns: repeat(16, minmax(0, 1fr)); gap: 0 2px; height: 30px; background: repeating-linear-gradient(to right, var(--u-line) 0 1px, transparent 1px calc(100% / 4)); border-radius: 4px; }
.mr-n { position: relative; display: flex; align-items: center; justify-content: center; height: 28px; margin-top: 1px; border-radius: 6px; background: var(--u-tint); color: var(--u-accent-text); font-size: 13px; line-height: 16px; font-weight: 500; overflow: hidden; }
.mr-n.is-tn { border-top-right-radius: 0; border-bottom-right-radius: 0; }
.mr-n.is-tp { border-top-left-radius: 0; border-bottom-left-radius: 0; margin-left: -2px; }
.mr-n--rest { background: none; box-shadow: inset 0 0 0 1px var(--u-line); }
.mr-n .l { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
.mr-play { position: absolute; top: 12px; bottom: 16px; left: 44px; width: 2px; border-radius: 1px; background: var(--u-accent); box-shadow: 0 0 0 1px var(--u-bg); animation: mr-sweep 3.2s linear infinite; }
@keyframes mr-sweep { from { left: 44px; } to { left: calc(100% - 16px); } }
@media (max-width: 1279px) { .mr-win__body { grid-template-columns: minmax(0, 1fr); } .mr-side { display: none; } .mr-win .ui-win__bar .ui-chip:nth-of-type(n + 2) { display: none; } }
/* the app frame's open pane: eight bars, the labels flipping between Western and sargam */
.mr-open { width: 100%; }
.mr-open .ui-head { padding: 10px 16px; }
.mr-sheet--wide .mr-m__g { height: 34px; }
.mr-sheet--wide .mr-n { height: 32px; }
.l-a { animation: mr-la 3.2s linear infinite; }
.l-b { animation: mr-lb 3.2s linear infinite; }
@keyframes mr-la { 0%, 44% { opacity: 1; } 50%, 94% { opacity: 0; } 100% { opacity: 1; } }
@keyframes mr-lb { 0%, 44% { opacity: 0; } 50%, 94% { opacity: 1; } 100% { opacity: 0; } }
.mr-sysrow--flip { position: relative; }
.mr-sysrow--flip .l-b { margin-left: -6px; position: relative; }
.mr-sysrow--flip .l-a, .mr-sysrow--flip .l-b { animation-name: mr-la; }
.mr-sysrow--flip .l-b { animation-name: mr-lb2; }
@keyframes mr-lb2 { 0%, 44% { color: var(--u-muted); box-shadow: none; } 50%, 94% { color: var(--u-ink); } 100% { color: var(--u-muted); } }
.mr-sysrow--flip .l-a { animation-name: mr-la2; }
@keyframes mr-la2 { 0%, 44% { color: var(--u-ink); } 50%, 94% { color: var(--u-muted); } 100% { color: var(--u-ink); } }
/* feature fragments */
.ui-panel > .ui-head { gap: 10px; }
.mr-chords { width: 100%; }
.mr-cstrip { position: relative; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px; padding: 14px 16px 6px; }
.mr-cb { display: grid; justify-items: center; gap: 2px; padding: 8px 0; border-radius: 8px; background: var(--u-fill); font-size: 13px; line-height: 16px; color: var(--u-ink); }
.mr-cb b { font-weight: 500; }
.mr-cb small { font-size: 13px; color: var(--u-muted); }
.mr-now { position: absolute; top: 14px; bottom: 6px; left: 16px; width: calc((100% - 32px - 28px) / 8); border-radius: 8px; box-shadow: inset 0 0 0 1.5px var(--u-accent); animation: mr-step 3.2s steps(7, jump-none) infinite; pointer-events: none; }
@keyframes mr-step { from { transform: translateX(0); } to { transform: translateX(calc(var(--mr-steps, 7) * (100% + 4px))); } }
.mr-list { list-style: none; margin: 0; padding: 4px 0 8px; }
.mr-list li { display: grid; grid-template-columns: 84px minmax(0, 1fr) 72px 40px; align-items: center; gap: 10px; min-height: 34px; padding: 4px 16px; font-size: 13px; line-height: 16px; color: var(--u-ink); }
.mr-list li + li { box-shadow: inset 0 1px 0 var(--u-line); }
.mr-list .mr-tr, .mr-list .mr-pn { color: var(--u-muted); }
.mr-list .mr-sc { font-weight: 500; }
.mr-list .mr-sc small { font-weight: 400; color: var(--u-muted); font-size: 13px; }
.mr-list i { height: 6px; border-radius: 3px; background: var(--u-fill-2); position: relative; overflow: hidden; }
.mr-list i::after { content: ""; position: absolute; inset: 0; width: calc(var(--v) * 100%); background: var(--u-accent); border-radius: 3px; }
.mr-list b { font-weight: 500; text-align: right; font-variant-numeric: tabular-nums; color: var(--u-muted); }
.mr-scales { width: min(420px, 100%); }
.mr-harm { width: min(440px, 100%); }
.mr-list--harm li { grid-template-columns: 20px minmax(0, 1fr) 72px 44px; }
.mr-trans { width: min(460px, 100%); }
.mr-tgrid { display: grid; gap: 2px; padding: 12px 16px 16px; }
.mr-trow { display: grid; grid-template-columns: 76px repeat(8, minmax(0, 1fr)); gap: 2px; align-items: center; }
.mr-trow span { height: 30px; display: flex; align-items: center; justify-content: center; border-radius: 6px; background: var(--u-fill); font-size: 13px; line-height: 16px; color: var(--u-ink); font-weight: 500; }
.mr-trow .mr-tl { justify-content: start; background: none; color: var(--u-muted); font-weight: 400; white-space: nowrap; }
.mr-trow.is-on span:not(.mr-tl) { background: var(--u-tint); color: var(--u-accent-text); }
.mr-trow.is-mute span:not(.mr-tl) { background: none; box-shadow: inset 0 0 0 1px var(--u-line); color: var(--u-muted); font-weight: 400; }
/* the tab screens: a degree ladder and the first sixteen notes as tiles */
.mr-sheetcard { width: min(640px, 100%); }
.mr-ladder { display: flex; align-items: center; gap: 6px; padding: 12px 16px 0; }
.mr-ladder .mr-label { margin-right: 6px; }
.mr-ladder > span:not(.mr-label) { min-width: 32px; height: 26px; padding: 0 8px; display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; box-shadow: inset 0 0 0 1px var(--u-line-2); font-size: 13px; color: var(--u-ink); font-weight: 500; }
.mr-ladder > span.is-tonic { background: var(--u-ink); color: var(--u-bg); box-shadow: none; }   /* same specificity as the span:not(.mr-label) rule above, so its color wins */
.mr-seq { display: flex; flex-wrap: wrap; gap: 6px; padding: 14px 16px 0; margin-bottom: 14px; box-sizing: content-box; max-height: 184px; overflow: hidden; }   /* four rows of tiles, whatever the width */
.mr-scale { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 16px 14px; border-top: 1px solid var(--u-line); font-size: 13px; line-height: 16px; color: var(--u-ink); }
.mr-scale b { font-weight: 500; }
.mr-scale .mr-degs { color: var(--u-muted); font-family: var(--u-mono, var(--font-mono)); }
.mr-scale .ui-chip { margin-left: auto; }
.mr-t { display: inline-flex; align-items: center; justify-content: center; gap: 6px; width: calc(var(--w) * 30px + (var(--w) - 1) * 6px); height: 40px; border-radius: 8px; background: var(--u-tint); color: var(--u-accent-text); font-size: 15px; line-height: 16px; font-weight: 500; }
.mr-t small { font-size: 13px; font-weight: 400; color: var(--u-muted); }
/* the transpose window on the band */
.mr-keytable { width: min(600px, 100%); }
.mr-cols { display: grid; grid-template-columns: 76px 100px minmax(0, 1fr); gap: 10px; padding: 0 16px; height: 32px; align-items: center; border-bottom: 1px solid var(--u-line); font-size: 13px; color: var(--u-soft); }
.mr-list--keys li { grid-template-columns: 76px 100px minmax(0, 1fr); min-height: 36px; }
.mr-list--keys .mr-semi { color: var(--u-muted); font-variant-numeric: tabular-nums; }
.mr-list--keys .mr-notes { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--u-text-2); font-family: var(--u-mono, var(--font-mono)); }
.mr-list--keys li.is-on { background: var(--u-tint); }
.mr-list--keys li.is-on .mr-semi::after { content: " as recorded"; }
/* ---- sections */
#analysis .app.ui { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); margin-top: var(--s-7); background: var(--u-bg); border: 1px solid var(--u-border); border-radius: var(--u-r); box-shadow: var(--u-shadow); }
#analysis .app > .app__pane { position: relative; min-width: 0; min-height: 0; overflow: hidden; }
#analysis .app > .app__pane + .app__pane { border-left: 1px solid var(--u-line); }
#analysis .app > .app__pane > .ui-panel { width: 100%; border: 0; border-radius: 0; box-shadow: none; }
#analysis .app > .app__pane::after { content: ""; position: absolute; inset: auto 0 0 0; height: 64px; background: linear-gradient(transparent, var(--u-bg)); pointer-events: none; }
@media (min-width: 1024px) and (max-width: 1279px) { #analysis .app.ui { grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); } }
@media (max-width: 1023px) {
  #analysis .app.ui { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  #analysis .app > .app__pane--list { max-height: 252px; }
  #analysis .app > .app__pane--list::after { display: none; }
  #analysis .app .ui-win__side { display: none; }
  #analysis .app .ui-win__body { grid-template-columns: minmax(0, 1fr); }
  #analysis .app > .app__pane + .app__pane { border-left: 0; border-top: 1px solid var(--u-line); }
}
@media (max-width: 639px) {
  #analysis .app.ui { grid-template-rows: minmax(0, 1fr); }
  #analysis .app > .app__pane--list { display: none; }
  #analysis .app > .app__pane + .app__pane { border-top: 0; }
  .mr-m { grid-template-columns: 16px minmax(0, 1fr); }
  .mr-ch small { display: none; }
  .hero--split .hero__media { min-height: 220px; }
  .mr-win .mr-m:nth-of-type(n + 3) { display: none; }
  .mr-win .mr-sysrow .ui-chip:nth-of-type(n + 4) { display: none; }
  .ui-panel[class*="mr-"] .ui-head .ui-meta { display: none; }
  .mr-sysrow--flip .ui-spacer, .mr-sysrow--flip .ui-meta { display: none; }
  .mr-files li { height: auto; min-height: 38px; padding-block: 6px; }
  .mr-list--keys .mr-notes { white-space: normal; overflow: visible; text-overflow: clip; }
  .mr-ladder { flex-wrap: wrap; }
  .mr-big { --mr-big: 26px; }
  .mr-names > li { padding-block: var(--s-3); grid-template-columns: minmax(0, 1fr); }
  .mr-names .rows__value { grid-column: 1; grid-row: auto; text-align: left; max-width: none; }
  .mr-input .ui-head { flex-wrap: wrap; }
}
#features .panel { --p-h: 336px; }
#questions .panel { --p-h: 440px; }
#questions > .wrap > .section-head { margin-bottom: 0; }
@media (min-width: 1024px) { #questions > .wrap > .faq { grid-row: 1 / span 2; } }
.mr-input { width: 100%; }
.mr-drop { display: grid; justify-items: center; gap: 6px; margin: 12px 16px 0; padding: 22px 16px; border-radius: var(--u-r2); border: 1.5px dashed var(--u-line-2); background: var(--u-fill); font-size: 13px; line-height: 16px; color: var(--u-muted); text-align: center; }
.mr-drop b { font-size: 15px; color: var(--u-ink); font-weight: 500; }
.mr-drop .ui-btn { margin-top: 6px; }
.mr-files { list-style: none; margin: 0; padding: 10px 0 8px; }
.mr-files li { display: grid; grid-template-columns: minmax(0, 1fr) 40px auto; align-items: center; gap: 10px; height: 36px; padding: 0 16px; font-size: 13px; line-height: 16px; color: var(--u-ink); }
.mr-files li + li { box-shadow: inset 0 1px 0 var(--u-line); }
.mr-files .mr-file { display: inline-flex; align-items: center; gap: 8px; min-width: 0; font-family: var(--u-mono, var(--font-mono)); }
.mr-files .ui-icon { width: 14px; height: 14px; color: var(--u-muted); flex: none; }
.mr-files .mr-dur { color: var(--u-muted); text-align: right; font-variant-numeric: tabular-nums; }
/* the statement's six names */
.mr-names { margin: 0; padding: 0; list-style: none; }
.mr-names > li { padding-block: var(--s-5); align-items: center; }
.mr-names .rows__name { display: flex; align-items: baseline; gap: var(--s-4); }
.mr-names .rows__value { color: var(--muted); white-space: normal; text-align: right; max-width: 18ch; }
.mr-big { font: var(--display-weight) var(--mr-big, 36px)/1 var(--font-display); letter-spacing: var(--display-tracking); min-width: 2.2ch; }
/* the selected tab in the primary button's fill */
.tab[aria-selected="true"] { background: var(--action); color: var(--action-ink); border-color: var(--action); }
.m-tab-ind { background: var(--action); }
.tabs.m-has-ind .tab[aria-selected="true"] { color: var(--action-ink); }
/* the nav marks the section on screen */
.nav__link[aria-current="true"] { color: var(--ink); text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 6px; }
@media (max-width: 1279px) { .mr-list li { grid-template-columns: 72px minmax(0, 1fr) 40px; } .mr-list i { display: none; } .mr-list--harm li { grid-template-columns: 20px minmax(0, 1fr) 44px; } .mr-list--keys li { grid-template-columns: 76px 100px minmax(0, 1fr); } }
#transpose .rows > li { grid-template-columns: minmax(0, 1fr); }
#scales .frame--split .stage > [hidden] { display: none; }
@media (max-width: 639px) {
  #features .panel { --p-h: 150px; }
  #features .stage { --fade-h: 40px; }
  .link { display: flex; justify-content: space-between; }   /* a row link, edge to edge */
  .mr-credit { display: none; }
  .mr-win__body { grid-template-columns: minmax(0, 1fr); }
  .mr-side { display: none; }
  .mr-names { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--s-5); }
  .mr-names > li, .mr-names > li:first-child { padding-block: var(--s-3); }
  #scales .frame--split { --ratio: 70%; }
  #questions { --hm: 2; }
  #questions .panel { --p-h: 620px; }
  #questions > .wrap { grid-template-rows: auto auto minmax(0, 1fr); }
  #questions > .wrap > .faq { align-self: center; }   /* the answers on the second screen */
  .closing__links { gap: var(--s-4); }
}
/* the split frames are as tall as their fragment needs (the card ends above the fade), not 5:4 */
@media (min-width: 1280px) { #scales .frame--split, #transpose .frame--split { --ratio: 480px; } }
/* 1024-1279: a split frame is about 420px wide: taller, with five rows of note tiles and two input chips */
@media (min-width: 1024px) and (max-width: 1279px) {
  #scales .frame--split, #transpose .frame--split { --ratio: 556px; }
  .mr-seq { max-height: 230px; }
  .mr-input .ui-head > .ui-chip:last-child { display: none; }
}
/* tablets 640-1023: the splits stack (the frame 44px under the words), the facts yield to the key table,
   the questions take two screens (the panel, then the answers), the feature panels grow to the screen's foot */
@media (min-width: 640px) and (max-width: 1023px) {
  #scales .frame--split, #transpose .frame--split { margin-top: var(--s-6); }
  #scales .frame--split { --ratio: 456px; }
  #transpose .frame--split { --ratio: 480px; }
  #transpose .stage { --kt-ax: max(56px, 50% - 197px); }
  #questions .panel { --p-h: 600px; }
  #questions > .wrap > .section-head { margin-bottom: var(--s-5); }
  #questions > .wrap > .q-panel { grid-column: 1 / span 6; }
  #questions > .wrap > .faq { grid-column: 7 / -1; }
  #questions .stage > .fit { --ax: 12px; }
  #questions .faq > .faq__item { padding: var(--s-4) 0; }
  .mr-input .ui-head > .ui-chip:last-child { display: none; }
  .mr-chords .ui-head .ui-meta { display: none; }
  .mr-cstrip { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .mr-cb:nth-of-type(n + 7) { display: none; }
  .mr-now { width: calc((100% - 32px - 20px) / 6); animation-timing-function: steps(5, jump-none); --mr-steps: 5; }
}
@media (max-width: 799px) { #transpose .rows { display: none; } }   /* the key table says it */
@media (min-width: 720px) and (max-width: 1023px) {
  #features > .wrap > .grid:last-child, #features > .wrap > .group > .grid:last-child { align-self: stretch; flex: 1 1 auto; min-height: 0; }
}
</style>
</head>`;

const NAV = `<header class="nav nav--centre">
  <div class="wrap nav__bar">
    <a class="skip-link" href="#top">Skip to content</a>
    <a class="nav__logo" href="#top">${LOGO}</a>
    <nav class="nav__links" aria-label="Main">
      <div class="nav__item">
        <a class="nav__link" href="#analysis">Analysis ${CHEV}</a>
        <div class="nav__menu">
          <div class="wrap grid">
            <div class="menu-col span-3"><p class="t-label">Read</p><a href="#analysis">Analysis window<span>Key, chords and melody of a recording</span></a><a href="#scales">Notation systems<span>Sargam, maqam names, solfège, jianpu</span></a></div>
            <div class="menu-col span-3"><p class="t-label">Work</p><a href="#features">Features<span>${SCALE_COUNT} scales, 16 partials</span></a><a href="#transpose">Transpose a recording<span>Any key, chords included</span></a></div>
          </div>
        </div>
      </div>
      <div class="nav__item"><a class="nav__link" href="#features">Features</a></div>
      <div class="nav__item"><a class="nav__link" href="#scales">Systems</a></div>
      <div class="nav__item"><a class="nav__link" href="#transpose">Transpose</a></div>
      <div class="nav__item"><a class="nav__link" href="#questions">Questions</a></div>
    </nav>
    <div class="nav__actions">
      <a class="btn btn--primary" href="app.html">Start an analysis</a>
    </div>
    <button class="nav__toggle" type="button" aria-expanded="false" aria-label="Menu"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
  </div>
</header>`;

const HERO = `  <section class="hero hero--split" data-enter aria-labelledby="hero-h">
    <div class="wrap"><div class="hero-text grid hero__grid">
      <div class="hero__text span-5">
        <p class="hero__kicker"><span class="dot" aria-hidden="true"></span>Analysis runs in your browser</p>
        <h1 id="hero-h">Music notation from any recording</h1>
        <p class="hero__lead">Drop in a song or record a phrase. Music Rec finds the key, chords and melody, writes the staff, and relabels the same notes as sargam, maqam names, solfège or jianpu.</p>
        <div class="btn-row"><a class="btn btn--primary" href="app.html">Start an analysis${ARROW}</a><a class="btn btn--secondary" href="#analysis">See a worked example</a></div>
        <dl class="hero-facts">
          <div><dt>Notation systems</dt><dd>${SYSTEM_COUNT}</dd></div>
          <div><dt>Scales matched</dt><dd>${SCALE_COUNT}</dd></div>
          <div><dt>Audio uploaded</dt><dd>None</dd></div>
        </dl>
      </div>
      <div class="hero__media span-6 start-7" data-ui-pause-host>
        <div class="stage stage--fade-b"><div class="at-corner fit to-edge" style="--fit-max: 760px; --ax: 40px; --ay: 40px; --ax-sm: 16px; --ay-sm: 16px" data-m-loop>
${heroWindow(ode)}
        </div></div>
      </div>
    </div></div>
  </section>`;

const ANALYSIS = `  <section class="section" id="analysis" aria-labelledby="analysis-h">
    <div class="wrap group">
      <div class="grid grid--top">
        <div class="span-5"><div class="section-head"><h2 id="analysis-h">One analysis window for all your music</h2></div></div>
        <div class="span-6 start-7"><p class="t-lead">Pick a recording and the key, tempo and chords are read first. The melody then lands on a 16th-note grid under its chords, labelled in the system you choose. <a class="link" href="#scales">See the six systems</a></p></div>
      </div>
      <div class="ui app fill" role="img" aria-label="The Music Rec window: a list of eleven recordings with their key and scale on the left, and the open recording, Ode to Joy, as eight bars on a 16th-note grid whose labels switch between letter names and sargam" data-ui-pause-host>
        <div class="app__pane app__pane--list">
${listPane()}
        </div>
        <div class="app__pane app__pane--open" data-m-loop>
${openPane(ode)}
        </div>
      </div>
    </div>
  </section>`;

const FEATURES = `  <section class="section g2" id="features" aria-labelledby="features-h">
    <div class="wrap">
      <div class="group">
        <div class="section-head">
          <h2 id="features-h">Features that read the whole recording</h2>
        </div>
        <div class="grid">
          <article class="card card--row card--open span-6">
            <h3>Finds the key and chords in the audio</h3>
            <p>Ode to Joy came back as ${esc(ode.keys[0].name)} with a profile correlation of ${ode.keys[0].correlation.toFixed(2)}, at ${ode.tempo.bpm} BPM, its I, V and V7 chords placed on the beat.</p>
            <div class="panel"><div class="stage stage--fade-b"><div class="at-rise fit" style="--fit-max: 400px; --ax: max(24px, 50% - 200px); --ay: 56px; --ay-sm: 16px" data-m-loop>
${chordsCard(ode)}
            </div></div></div>
          </article>
          <article class="card card--row card--open span-6">
            <h3>Matches ${SCALE_COUNT} scales at once</h3>
            <p>Each tradition gets its own best fit. Here Bilawal thaat, Dheerasankarabharanam and Maqam Ajam all cover ${pct(ode.scales.hindustani.matches[0].coverage)} of the notes.</p>
            <div class="panel"><div class="stage stage--fade-b"><div class="at-rise to-edge" style="--ax: max(24px, 50% - 210px); --ay: 40px; --ay-sm: 16px">
${scalesCard(ode)}
            </div></div></div>
          </article>
        </div>
      </div>
      <div class="grid">
        <article class="card card--row card--open span-6">
          <h3>Shows the music's harmonic series</h3>
          <p>The tonic ${esc(ode.harmonics.f0Name)} at ${ode.harmonics.f0} Hz, its partials to the eighth, and how far each natural harmonic sits from equal temperament: the fifth partial ${Math.abs(ode.harmonics.partials[4].centsOff)} cents low.</p>
          <div class="panel"><div class="stage stage--fade-b"><div class="at-right to-edge" style="--ax: 32px; --ay: 40px; --ay-sm: 16px">
${harmonicsCard(ode)}
          </div></div></div>
        </article>
        <article class="card card--row card--open span-6">
          <h3>Transposes the notation to any key</h3>
          <p>Move the whole tune by semitones and read the new letter names beside the old. Sargam stays put: Ga is Ga in D major and in A major.</p>
          <div class="panel"><div class="stage stage--fade-b"><div class="at-corner to-edge" style="--ax: 24px; --ay: 28px; --ax-sm: 16px; --ay-sm: 16px">
${transposeCard(ode)}
          </div></div></div>
        </article>
        <p class="span-12" style="margin-top: var(--s-2)"><a class="link" href="#analysis">See the analysis window</a></p>
      </div>
    </div>
  </section>`;

const NAMES = [
  ['western', 'Western', 'the letter name'], ['solfege', 'Solfège', 'movable Do: Mi is the third'], ['hindustani', 'Sargam', 'Ga, the Hindustani third'],
  ['carnatic', 'Carnatic', 'G3, antara gandhara'], ['arabic', 'Maqam', 'the letter, quarter tones marked'], ['jianpu', 'Jianpu', 'the degree as a number'],
];
const STATEMENT = `  <section class="section" id="systems" aria-labelledby="systems-h" style="--h: 1">
    <div class="wrap grid grid--middle">
      <div class="span-6" data-moment="liquid-type">
        <h2 id="systems-h" class="mo-lt__type">One tune, six notations</h2>
        <p class="t-lead" style="margin-top: var(--s-5); max-width: 42ch">The notes never change, only their names. The F♯ that opens Ode to Joy in D major, in each system:</p>
      </div>
      <ul class="rows mr-names span-6 start-7">
${NAMES.map(([sys, name, what]) => `        <li><span class="rows__name"><b class="mr-big">${esc(ode.melody[0].labels[sys])}</b>${name}</span><span class="rows__value">${what}</span></li>`).join('\n')}
      </ul>
    </div>
  </section>`;

/** The first notes of a recording as one system writes them, e.g. "Mi Fa Sol": the tiles the tab shows. */
const opening = (d, sys, n = 3) => d.melody.slice(0, n).map((note) => esc(note.labels[sys])).join('&nbsp;');   // one unbreakable run
const COUNT = { 5: 'five', 6: 'six', 7: 'seven' };
const TABS = [
  { id: 1, label: 'Read sargam', d: bhup, sys: 'hindustani', title: 'Sargam', text: `Raga Bhupali on ${esc(bhup.pitchClassLabels.western[tonicIndex(bhup)])} reads ${bhup.pitchClassLabels.hindustani.map(esc).join('&nbsp;')}, ${COUNT[bhup.pitchClassLabels.hindustani.length] ?? bhup.pitchClassLabels.hindustani.length} notes with Sa on ${esc(bhup.pitchClassLabels.western[tonicIndex(bhup)])}. Music Rec heard ${esc(bhup.keys[0].name)} and matched ${esc(bhup.scales.hindustani.matches[0].name)} at ${pct(bhup.scales.hindustani.matches[0].coverage)}.`, link: ['#features', 'See the scale matches'] },
  { id: 2, label: 'Read maqam', d: rast, sys: 'arabic', title: 'Maqam', text: `Maqam Rast on C has a third between E and E♭. The pitch tracker put it ${Math.abs(rast.melody[2].cents)} cents under E and the Arabic system writes it E half-flat.`, link: ['#questions', 'How quarter tones are read'] },
  { id: 3, label: 'Read solfège', d: ode, sys: 'solfege', title: 'Solfège', text: `Movable Do: Do sits on the tonic, so Ode to Joy in ${esc(ode.keys[0].name)} opens ${opening(ode, 'solfege')}. Transpose it and the syllables stay the same.`, link: ['#transpose', 'See transposition'] },
  { id: 4, label: 'Read jianpu', d: sak, sys: 'jianpu', title: 'Jianpu', text: `Numbers 1 to 7 from the tonic with dots for the octave. Sakura in ${esc(sak.keys[0].name)} runs ${opening(sak, 'jianpu')}, its scale matched as ${esc(sak.scales['east-asian'].matches[0].name)}.`, link: ['#analysis', 'See the analysis window'] },
];
const SCALES = `  <section class="section" id="scales" aria-labelledby="scales-h">
    <div class="wrap grid grid--top">
      <div class="span-5">
        <div class="section-head"><h2 id="scales-h">Notation systems for every tradition</h2><p class="muted">Four recordings, each labelled the way its tradition writes it.</p></div>
        <div class="tabs" role="tablist" aria-label="Notation systems">
${TABS.map((t, i) => `          <button class="tab" role="tab" id="tabbtn-${t.id}" aria-selected="${i === 0}" aria-controls="tab-${t.id} screen-${t.id}" type="button">${t.label}</button>`).join('\n')}
        </div>
${TABS.map((t, i) => `        <div class="stack-4" role="tabpanel" id="tab-${t.id}" aria-labelledby="tabbtn-${t.id}"${i ? ' hidden' : ''} style="margin-top: var(--s-5)"><p>${t.text}</p><a class="link" href="${t.link[0]}">${t.link[1]}</a></div>`).join('\n')}
      </div>
      <div class="frame frame--split span-6 start-7">
        <div class="stage stage--fade-b">
${TABS.map((t, i) => `          <div class="at-corner to-edge" id="screen-${t.id}" style="--ax: 48px; --ay: 48px; --ax-sm: 16px; --ay-sm: 16px"${i ? ' hidden' : ''}>
${sheet(t.d, t.sys, t.title)}
          </div>`).join('\n')}
        </div>
      </div>
    </div>
  </section>`;

const TRANSPOSE = `  <section class="section ground-inverse" id="transpose" aria-labelledby="transpose-h">
    <div class="wrap grid grid--top">
      <div class="span-5">
        <div class="section-head"><h2 id="transpose-h">Transposes the music to any key</h2><p>Slide the key by semitones and the staff, letter names and chord symbols move together. Relative systems stay where they are: Sa is still Sa, Do is still Do.</p></div>
        <ul class="rows">
          <li><span class="rows__name">${esc(ode.keys[0].name)} to A major</span><p>${esc(ode.transpositions.find((t) => t.semis === 0).firstNotes.slice(0, 3).join(' '))} becomes ${esc(ode.transpositions.find((t) => t.semis === -5).firstNotes.slice(0, 3).join(' '))}</p></li>
          <li><span class="rows__name">Chords follow</span><p>${esc(ode.chords.slice(0, 4).map((c) => c.roman).join(' '))} keeps its numerals in every key</p></li>
          <li><span class="rows__name">Sharps or flats</span><p>Chosen by the new key, so F major is written with B♭</p></li>
        </ul>
        <p style="margin-top: var(--s-5)"><a class="link" href="#questions">Read the questions</a></p>
      </div>
      <div class="frame frame--split span-6 start-7" data-visual data-fx="grain-gradient" data-fx-seed="4821" data-fx-params='{"speed": 0.25, "grainMotion": 0, "calmX": 0.6, "calmY": 0.55}'>
        <div class="stage stage--fade-b"><div class="at-corner" style="--ax: var(--kt-ax, 56px); --ay: 40px; --ax-sm: 16px; --ay-sm: 16px">
${keyTable(ode)}
        </div></div>
      </div>
    </div>
  </section>`;

const FAQ = `  <section class="section" id="questions" aria-labelledby="questions-h">
    <div class="wrap grid grid--top">
      <div class="section-head span-5"><h2 id="questions-h">Questions</h2></div>
      <div class="q-panel span-5">
        <div class="panel" data-ui-pause-host><div class="stage stage--fade-b"><div class="at-rise fit" style="--fit-max: 400px; --ax: max(24px, 50% - 200px); --ay: 40px; --ay-sm: 16px">
${inputPanel()}
        </div></div></div>
        <p style="margin-top: var(--s-5)"><a class="link" href="#analysis">See the analysis window</a></p>
      </div>
      <div class="faq span-6 start-7">
        <div class="faq__item"><h3>Which audio can I drop in?</h3><p>MP3, WAV, M4A, OGG or FLAC, a microphone take, or a song found by name.</p></div>
        <div class="faq__item"><h3>Do my audio files get uploaded?</h3><p>No. Analysis runs in your browser; only a song search by name goes to Apple's catalogue.</p></div>
        <div class="faq__item"><h3>Can the notation show quarter tones?</h3><p>Yes. Pitch is tracked in cents and the Arabic system writes the nearest quarter tone.</p></div>
        <div class="faq__item"><h3>Which notation systems does it write?</h3><p>Western staff, Hindustani and Carnatic sargam, Arabic maqam names, solfège and jianpu.</p></div>
        <div class="faq__item"><h3>Does it know all 72 melakartas?</h3><p>Yes, with 12 janya scales, 22 Hindustani thaats and ragas, 18 maqamat and 17 Western scales.</p></div>
      </div>
    </div>
  </section>`;

const FOOTER = `<footer class="footer closing footer--dark ground-inverse" id="contact" aria-labelledby="close-h">
  <div class="wrap">
    <div class="closing__cta close--type">
      <div class="section-head">
        <h2 id="close-h">Put your recording on the staff</h2>
        <p class="t-small muted">Free, in the browser. Nothing to install.</p>
      </div>
      <a class="btn btn--primary btn--xl btn--wide" href="app.html">Start an analysis${ARROW}</a>
    </div>
    <div class="closing__links">
      <div class="grid">
        <div class="span-4 stack-4">
          <a class="nav__logo" href="#top">${LOGO}</a>
          <p class="footer__lede">Audio to notation, in the scale you read.</p>
        </div>
        <div class="span-2 footer__col"><h3>Analysis</h3><ul><li><a href="#analysis">Worked example</a></li><li><a href="#features">Key and chords</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Scales</h3><ul><li><a href="#systems">Six systems</a></li><li><a href="#scales">Sargam and maqam</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Transpose</h3><ul><li><a href="#transpose">Any key</a></li><li><a href="#features">Harmonic series</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Questions</h3><ul><li><a href="#questions">Files and privacy</a></li><li><a href="#questions">Quarter tones</a></li></ul></div>
      </div>
      <div class="footer__legal">
        <span>&copy; 2026 Music Rec &nbsp; <a href="privacy.html">Privacy</a></span>
      </div>
      <p class="t-small muted mr-credit" style="margin-top: var(--s-4)">The figures on this page are Music Rec's own readings of renderings of public-domain tunes and raga and maqam phrases.</p>
    </div>
  </div>
</footer>`;

const DEAL = `<!-- type: software
     deal: hero split, nav nav-centre, close close-type, footer footer-dark, rhythm dark-band (#transpose),
           buttons solid, mark stack, grounds none (lit ground sage); palette three-stones, type geist
     moments: liquid-type (#systems, the statement)
     effect: grain-gradient in the one [data-visual] frame (#transpose, band slot)
     screens: hero 1 · #analysis 1 · #features 2 · #systems 1 · #scales 1 · #transpose 1 · #questions 1 · footer 1
     data: every number is from landing/data/*.json, the app's own analyzer run on landing/tracks (scripts/landing) -->`;

const page = `${HEAD}
<body>
${DEAL}
${NAV}

<main id="top">
${HERO}

${ANALYSIS}

${FEATURES}

${STATEMENT}

${SCALES}

${TRANSPOSE}

${FAQ}
</main>

${FOOTER}
<script type="module" src="assets/system.js"></script>
<script type="module" src="assets/motion/motion.js"></script>
<script type="module" src="assets/layout/layout.js"></script>
<script>
// the nav marks the section on screen (aria-current on its link) as the visitor scrolls
(() => {
  const links = [...document.querySelectorAll('.nav__links a.nav__link[href^="#"]')];
  const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  if (!byId.size) return;
  const secs = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  let queued = false;
  const mark = () => {
    queued = false;
    const mid = innerHeight / 2;
    let on = null;
    for (const s of secs) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) on = s; }
    for (const a of links) { if (on && byId.get(on.id) === a) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
  mark();
})();
</script>
</body>
</html>
`;
writeFileSync(join(ROOT, 'index.html'), page);

const privacy = `<!doctype html>
<html lang="en" data-type="software" data-radius="soft" data-ground="sage" data-buttons="solid">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Music Rec: privacy</title>
<meta name="description" content="What Music Rec does with your audio: nothing leaves your device except a song search by name.">
<meta name="robots" content="noindex">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#0a0a0b">
<meta name="site-kind" content="software">
<meta name="page-type" content="software">
<link rel="preload" href="fonts/Geist-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/SpaceGrotesk-Variable-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face { font-family: "Geist"; src: url("fonts/Geist-Variable.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: "Geist Mono"; src: url("fonts/GeistMono-Variable.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: "Space Grotesk"; src: url("fonts/SpaceGrotesk-Variable-latin.woff2") format("woff2"); font-weight: 300 700; font-display: swap; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: "Space Grotesk"; src: url("fonts/SpaceGrotesk-Variable-latin-ext.woff2") format("woff2"); font-weight: 300 700; font-display: swap; unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
</style>
<link rel="stylesheet" href="assets/system.css">
<style>
:root {
  --p-bg: #0a0a0b; --p-surface: #232328; --p-ink: #ededee; --p-muted: #9a9aa1;
  --p-accent: #8da37f; --p-accent-ink: #0d120b; --p-action: #8da37f; --p-action-ink: #0d120b;
  --p-inv-bg: #141a12; --p-inv-surface: #1f2a1c; --p-inv-ink: #ededee; --p-inv-muted: #a3ad9c;
  --p-inv-accent: #c9d9bf; --p-inv-accent-ink: #0d120b; --p-inv-action: #ededee; --p-inv-action-ink: #0d120b;
  --font-display: "Space Grotesk", "Geist", system-ui, sans-serif; --font-text: "Geist", system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 500; --display-tracking: -0.035em; --display-tracking-xl: -0.045em;
}
</style>
</head>
<body>
<header class="nav nav--centre">
  <div class="wrap nav__bar">
    <a class="skip-link" href="#top">Skip to content</a>
    <a class="nav__logo" href="index.html">${LOGO}</a>
    <nav class="nav__links" aria-label="Main"><div class="nav__item"><a class="nav__link" href="index.html#analysis">Analysis</a></div><div class="nav__item"><a class="nav__link" href="index.html#questions">Questions</a></div></nav>
    <div class="nav__actions"><a class="btn btn--primary" href="app.html">Start an analysis</a></div>
    <button class="nav__toggle" type="button" aria-expanded="false" aria-label="Menu"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
  </div>
</header>
<main id="top">
  <section class="section" aria-labelledby="privacy-h" style="--h: 1">
    <div class="wrap grid grid--top">
      <div class="span-5"><div class="section-head"><h1 id="privacy-h">Privacy</h1><p class="muted">What happens to a recording you analyse.</p></div></div>
      <div class="span-6 start-7 faq">
        <div class="faq__item"><h3>Your audio stays on your device</h3><p>Files you drop in and phrases you record are decoded and analysed in your browser. Nothing is uploaded and nothing is stored once you close the page.</p></div>
        <div class="faq__item"><h3>One request leaves the page</h3><p>Searching a song by name sends your search words to Apple's iTunes Search API and plays back its 30-second preview. No search, no request.</p></div>
        <div class="faq__item"><h3>No accounts, cookies or analytics</h3><p>Music Rec sets no cookies, keeps no account and runs no analytics or advertising code.</p></div>
        <div class="faq__item"><h3>The figures on the home page</h3><p>Every key, chord, scale and harmonic shown there is Music Rec's own reading of a rendering of a public-domain tune or a raga or maqam phrase.</p></div>
        <div class="faq__item"><h3>The Mac app</h3><p>The desktop app serves the same page from your own computer and asks macOS for the microphone only when you record.</p></div>
      </div>
    </div>
  </section>
</main>
<footer class="footer closing footer--dark ground-inverse" aria-label="Footer">
  <div class="wrap">
    <div class="closing__links">
      <div class="grid">
        <div class="span-4 stack-4"><a class="nav__logo" href="index.html">${LOGO}</a><p class="footer__lede">Audio to notation, in the scale you read.</p></div>
        <div class="span-2 footer__col"><h3>Pages</h3><ul><li><a href="index.html">Home</a></li><li><a href="index.html#questions">Questions</a></li></ul></div>
      </div>
      <div class="footer__legal"><span>&copy; 2026 Music Rec</span></div>
    </div>
  </div>
</footer>
<script type="module" src="assets/system.js"></script>
</body>
</html>
`;
writeFileSync(join(ROOT, 'privacy.html'), privacy);
// After `vite build` the pages go into dist beside the kit copy (public/assets -> dist/assets) and the app.
const DIST = join(ROOT, 'dist');
if (existsSync(join(DIST, 'app.html'))) {
  writeFileSync(join(DIST, 'index.html'), page);
  writeFileSync(join(DIST, 'privacy.html'), privacy);
  for (const f of ['share.jpg']) if (existsSync(join(ROOT, f))) copyFileSync(join(ROOT, f), join(DIST, f));
}
console.log(`index.html ${page.length} bytes, privacy.html ${privacy.length} bytes${existsSync(join(DIST, 'index.html')) ? ', copied to dist' : ''}`);
