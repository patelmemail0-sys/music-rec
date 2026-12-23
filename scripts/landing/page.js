// Landing page runtime: the hero window reads Ode to Joy as it plays, the notation system switches, and a dropped
// file is handed to the analysis window through IndexedDB. No network, no analytics.
(() => {
  const D = window.MR;
  if (!D) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- notation system switch (ladder column heads and the section tabs drive every grid on the page)
  const SYSTEMS = ['western', 'solfege', 'hindustani', 'carnatic', 'arabic', 'jianpu'];
  const cells = $$('[data-western]');
  function setSystem(sys) {
    if (!SYSTEMS.includes(sys)) return;
    for (const el of cells) { const v = el.dataset[sys]; if (v !== undefined) el.textContent = v; }
    for (const b of $$('[data-sys]')) {
      const on = b.dataset.sys === sys;
      b.classList.toggle('on', on);
      if (b.getAttribute('role') === 'tab') b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    for (const el of $$('[data-sys-name]')) el.textContent = $(`[data-sys="${sys}"]`)?.textContent.trim() ?? sys;
  }
  for (const b of $$('[data-sys]')) b.addEventListener('click', () => setSystem(b.dataset.sys));

  // ---- the live reading
  const audio = $('#ode'), play = $('#play'), time = $('#time'), ph = $('#ph'), nowChord = $('#now-chord'), barNo = $('#bar-no');
  const rungs = new Map($$('.rung[data-c]').map((r) => [Number(r.dataset.c), r]));
  const cellAt = new Map($$('.mg .c[data-m]').map((c) => [`${c.dataset.m}:${c.dataset.t}`, c]));
  const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  let t = 0, last = performance.now(), litRung = null, litCells = [], lastChord = '';
  function render(now) {
    // the note under the playhead
    let note = null;
    for (const n of D.melody) if (now >= n[0] && now < n[1]) { note = n; break; }
    let rung = null;
    if (note) { let rel = note[2] - D.tonic; if (rel !== 12) rel = ((rel % 12) + 12) % 12; rung = rungs.get(rel * 100) ?? null; }
    if (rung !== litRung) { litRung?.classList.remove('now'); rung?.classList.add('now'); litRung = rung; }
    // the grid cell under the playhead, in every grid on the page
    let mi = -1, tick = 0;
    for (let i = 0; i < D.measures.length; i++) { const m = D.measures[i]; if (now >= m[0] && now < m[1]) { mi = i; tick = Math.min(15, Math.floor(((now - m[0]) / (m[1] - m[0])) * 16)); break; } }
    const next = mi < 0 ? [] : $$(`.mg .c[data-m="${mi}"][data-t="${tick}"]`);
    if (next[0] !== litCells[0]) { for (const c of litCells) c.classList.remove('now'); for (const c of next) c.classList.add('now'); litCells = next; }
    if (barNo && mi >= 0) barNo.textContent = `bar ${mi + 1} of ${D.measures.length}`;
    // chord, playhead, clock
    let chord = '';
    for (const c of D.chords) if (now >= c[0] && now < c[1]) { chord = c[2]; break; }
    if (chord !== lastChord && nowChord) { nowChord.innerHTML = chord ? `chord <b>${chord}</b>` : ''; lastChord = chord; }
    if (ph) ph.style.left = `calc(${(now / D.dur) * 100}% * var(--strip-w, 1) + var(--strip-x, 0px))`;
    if (time) time.textContent = `${fmt(now)} / ${fmt(D.dur)}`;
  }
  function frame(nowMs) {
    if (audio && !audio.paused && !audio.ended) t = audio.currentTime;
    else if (!reduced) t = (t + (nowMs - last) / 1000) % D.dur;
    last = nowMs;
    render(t);
    requestAnimationFrame(frame);
  }
  if (cellAt.size || rungs.size) {
    render(0);
    if (!reduced || audio) requestAnimationFrame(frame);
  }
  if (audio && play) {
    const label = play.querySelector('span:last-child');
    const setPlaying = (p) => { if (label) label.textContent = p ? 'Pause' : 'Play'; play.classList.toggle('playing', p); play.setAttribute('aria-label', p ? 'Pause' : 'Play'); };
    play.addEventListener('click', () => { if (audio.paused) { audio.currentTime = t % D.dur; audio.play().catch(() => undefined); } else audio.pause(); });
    audio.addEventListener('play', () => setPlaying(true));
    audio.addEventListener('pause', () => setPlaying(false));
    audio.addEventListener('ended', () => { setPlaying(false); t = 0; });
  }
  // the strip's geometry, so the playhead can be positioned in CSS without layout reads every frame
  const strip = $('.w-strip svg');
  const fit = () => { if (!strip || !ph) return; const r = strip.getBoundingClientRect(), p = strip.parentElement.getBoundingClientRect(); ph.parentElement.style.setProperty('--strip-w', String(r.width / p.width)); ph.parentElement.style.setProperty('--strip-x', `${r.left - p.left}px`); };
  fit(); addEventListener('resize', fit);

  // ---- the dropzone hands a file to the analysis window
  function handoff(file) {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) return resolve(false);
      const req = indexedDB.open('music-rec', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('handoff');
      req.onerror = () => resolve(false);
      req.onsuccess = () => {
        const db = req.result, tx = db.transaction('handoff', 'readwrite');
        tx.objectStore('handoff').put(file, 'file');
        tx.oncomplete = () => { db.close(); resolve(true); };
        tx.onerror = () => resolve(false);
      };
    });
  }
  const drop = $('.dropzone'), input = $('.dropzone input');
  if (drop && input) {
    const go = async (file) => { if (file) await handoff(file); location.href = 'app.html'; };
    drop.addEventListener('click', (e) => { if (e.target !== input) input.click(); });
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => go(input.files && input.files[0]));
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); go(e.dataTransfer.files && e.dataTransfer.files[0]); });
  }
})();
