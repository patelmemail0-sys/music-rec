import { useEffect, useRef, useState } from 'react';
import type { AudioSource } from '../types';
import { Recorder, type LiveReading } from '../audio/recorder';
import { searchSongs, fetchPreview, type SongResult } from '../search/itunes';
import { midiToName, formatCents } from '../theory/pitch';

type Tab = 'upload' | 'record' | 'search';
const TABS: Array<[Tab, string]> = [['upload', 'Upload a file'], ['record', 'Record live'], ['search', 'Search a song']];

/** The sheet before a recording: three ways to put one on it. */
export function InputPanel({ onSource, busy, hasResult, onClose }: { onSource: (s: AudioSource) => void; busy: boolean; hasResult: boolean; onClose?: () => void }) {
  const [tab, setTab] = useState<Tab>(() => (typeof location !== 'undefined' && location.hash === '#record' ? 'record' : location.hash === '#search' ? 'search' : 'upload'));
  return (
    <section className="input-sheet" aria-labelledby="input-h">
      <div className="sheet-head">
        <div>
          <h2 id="input-h">{hasResult ? 'Another recording' : 'Put a recording on the sheet'}</h2>
          <div className="sub">An audio file, a live take, or a song found by name. It is read on this device; nothing is uploaded.</div>
        </div>
        {hasResult && onClose && <button type="button" className="btn quiet" onClick={onClose}>Back to the analysis</button>}
      </div>
      <div className="tabs" role="tablist" aria-label="Source">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-controls={`src-${id}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div className="sheet-body" role="tabpanel" id={`src-${tab}`}>
        {tab === 'upload' && <UploadTab onSource={onSource} busy={busy} />}
        {tab === 'record' && <RecordTab onSource={onSource} busy={busy} />}
        {tab === 'search' && <SearchTab onSource={onSource} busy={busy} />}
      </div>
    </section>
  );
}

function UploadTab({ onSource, busy }: { onSource: (s: AudioSource) => void; busy: boolean }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const handle = (file: File | undefined) => {
    if (!file) return;
    onSource({ kind: 'file', name: file.name, subtitle: `${(file.size / 1e6).toFixed(1)} MB · ${file.type || 'audio'}`, blob: file, url: URL.createObjectURL(file) });
  };
  return (
    <>
      <div
        className={`dropzone ${over ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files?.[0]); }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        aria-label="Drop an audio file here or choose one"
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
      >
        <input ref={inputRef} type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.webm" onChange={(e) => handle(e.target.files?.[0])} disabled={busy} />
        <b>Drop an audio file here</b>
        <span>MP3, WAV, M4A, OGG or FLAC. Long files are read up to ten minutes in.</span>
        <span className="btn primary" aria-hidden="true">Choose a file</span>
      </div>
      <p className="note">The key, tempo, chords, melody and bass are read first; then the tune is written out in the notation you pick on the ladder.</p>
    </>
  );
}

function RecordTab({ onSource, busy }: { onSource: (s: AudioSource) => void; busy: boolean }) {
  const recRef = useRef<Recorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [reading, setReading] = useState<LiveReading>({ level: 0, midi: null, confidence: 0 });
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef(0);

  useEffect(() => () => { clearInterval(timerRef.current); void recRef.current?.stop().catch(() => undefined); }, []);

  const start = async () => {
    setError(null);
    if (!Recorder.supported()) { setError('This browser cannot record from the microphone. Upload a file instead.'); return; }
    try {
      const r = new Recorder();
      r.onReading = setReading;
      await r.start();
      recRef.current = r;
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (e) {
      setError(`The microphone could not be opened (${e instanceof Error ? e.message : 'permission denied'}). Allow microphone access and try again.`);
    }
  };
  const stop = async () => {
    clearInterval(timerRef.current);
    const r = recRef.current;
    if (!r) return;
    const blob = await r.stop();
    recRef.current = null;
    setRecording(false);
    const stamp = new Date().toLocaleTimeString();
    onSource({ kind: 'recording', name: `Live recording ${stamp}`, subtitle: `${seconds}s · ${blob.type || 'audio'}`, blob, url: URL.createObjectURL(blob) });
  };

  const noteText = reading.midi !== null ? midiToName(reading.midi) : '—';
  const cents = reading.midi !== null ? formatCents((reading.midi - Math.round(reading.midi)) * 100) : '';

  return (
    <div className="record-box">
      <p className="note">Sing, hum or play. The tuner shows the note it hears; stop to read the whole take.</p>
      <div className="live-note" aria-live="polite">{noteText}<small>{cents}</small></div>
      <div className="meter" aria-hidden="true"><div style={{ width: `${Math.round(reading.level * 100)}%` }} /></div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        {!recording ? (
          <button type="button" className="btn primary" onClick={start} disabled={busy}>Start recording</button>
        ) : (
          <button type="button" className="btn active" onClick={stop}>Stop and read the take ({seconds}s)</button>
        )}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
    </div>
  );
}

function SearchTab({ onSource, busy }: { onSource: (s: AudioSource) => void; busy: boolean }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SongResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState<number | null>(null);

  const search = async () => {
    if (!q.trim()) return;
    setLoading(true); setError(null);
    try { setResults(await searchSongs(q.trim())); }
    catch (e) { setError(e instanceof Error ? e.message : 'The search did not go through. Check the connection and try again.'); }
    finally { setLoading(false); }
  };
  const pick = async (r: SongResult) => {
    setFetching(r.id); setError(null);
    try {
      const blob = await fetchPreview(r.previewUrl);
      onSource({ kind: 'search', name: r.title, subtitle: `${r.artist} · 30 s preview`, blob, url: URL.createObjectURL(blob), artworkUrl: r.artworkUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The preview could not be fetched. Try another result.');
    } finally { setFetching(null); }
  };

  return (
    <div>
      <form className="search-row" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <input type="search" placeholder="Song title or artist" aria-label="Song title or artist" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="btn primary" disabled={loading || busy}>{loading ? 'Searching…' : 'Search'}</button>
      </form>
      <p className="note" style={{ marginTop: 8 }}>Searches Apple's public catalogue and reads the official 30-second preview. Only the words you type leave this device. For a whole track, upload the file.</p>
      {error && <div className="error" role="alert" style={{ marginTop: 10 }}>{error}</div>}
      {results && results.length === 0 && <div className="notice" style={{ marginTop: 12 }}>Nothing found for “{q}”. Try the artist's name or a shorter title.</div>}
      {results && results.length > 0 && (
        <div className="results">
          {results.map((r) => (
            <button key={r.id} type="button" className="result" onClick={() => pick(r)} disabled={busy || fetching !== null}>
              {r.artworkUrl ? <img src={r.artworkUrl} alt="" /> : <div style={{ width: 44, height: 44 }} />}
              <div className="meta">
                <div style={{ fontWeight: 600 }}>{r.title}</div>
                <div className="muted">{r.artist}{r.album ? ` · ${r.album}` : ''}</div>
              </div>
              <span className="chip plain">{fetching === r.id ? 'Loading…' : 'Read'}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
