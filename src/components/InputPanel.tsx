import { useEffect, useRef, useState } from 'react';
import type { AudioSource } from '../types';
import { Recorder, type LiveReading } from '../audio/recorder';
import { searchSongs, fetchPreview, type SongResult } from '../search/itunes';
import { midiToName, formatCents } from '../theory/pitch';

type Tab = 'upload' | 'record' | 'search';

export function InputPanel({ onSource, busy }: { onSource: (s: AudioSource) => void; busy: boolean }) {
  const [tab, setTab] = useState<Tab>('upload');
  return (
    <section className="card input-panel">
      <div className="card-head">
        <h2>1 · Choose a sound source</h2>
        <span className="muted">MP3 / WAV / M4A / OGG upload, live microphone, or search any song</span>
      </div>
      <div className="tabs seg">
        <button className={tab === 'upload' ? 'active' : ''} onClick={() => setTab('upload')}>Upload audio</button>
        <button className={tab === 'record' ? 'active' : ''} onClick={() => setTab('record')}>Record live</button>
        <button className={tab === 'search' ? 'active' : ''} onClick={() => setTab('search')}>Search a song</button>
      </div>
      {tab === 'upload' && <UploadTab onSource={onSource} busy={busy} />}
      {tab === 'record' && <RecordTab onSource={onSource} busy={busy} />}
      {tab === 'search' && <SearchTab onSource={onSource} busy={busy} />}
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
    <div
      className={`dropzone ${over ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files?.[0]); }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
    >
      <input ref={inputRef} type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.webm" onChange={(e) => handle(e.target.files?.[0])} disabled={busy} />
      <div style={{ fontSize: '1.05rem', fontWeight: 600 }}>Drop an audio file here, or click to browse</div>
      <div className="muted">Everything runs in your browser — nothing is uploaded to a server. Long files are analyzed up to 10 minutes.</div>
    </div>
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
    if (!Recorder.supported()) { setError('This browser does not support microphone recording.'); return; }
    try {
      const r = new Recorder();
      r.onReading = setReading;
      await r.start();
      recRef.current = r;
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (e) {
      setError(`Microphone access failed: ${e instanceof Error ? e.message : 'permission denied'}`);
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
      <div className="muted">Sing, hum, or play an instrument. The live note shows what the tuner hears; stop to analyze the full take.</div>
      <div className="live-note" aria-live="polite">{noteText} <small style={{ fontSize: '1rem' }}>{cents}</small></div>
      <div className="meter"><div style={{ width: `${Math.round(reading.level * 100)}%` }} /></div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        {!recording ? (
          <button className="btn primary" onClick={start} disabled={busy}>● Start recording</button>
        ) : (
          <button className="btn danger" onClick={stop}>■ Stop &amp; analyze ({seconds}s)</button>
        )}
      </div>
      {error && <div className="error">{error}</div>}
    </div>
  );
}

function SearchTab({ onSource, busy }: { onSource: (s: AudioSource) => void; busy: boolean }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SongResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState<number | null>(null);

  const search = async () => {
    if (!q.trim()) return;
    setLoading(true); setError(null);
    try { setResults(await searchSongs(q.trim())); }
    catch (e) { setError(e instanceof Error ? e.message : 'Search failed'); }
    finally { setLoading(false); }
  };
  const pick = async (r: SongResult) => {
    setFetching(r.id); setError(null);
    try {
      const blob = await fetchPreview(r.previewUrl);
      onSource({ kind: 'search', name: r.title, subtitle: `${r.artist} · 30 s preview`, blob, url: URL.createObjectURL(blob), artworkUrl: r.artworkUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not fetch preview');
    } finally { setFetching(null); }
  };

  return (
    <div>
      <form className="search-row" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <input type="search" placeholder="Song title, artist… (e.g. “Tum Hi Ho”, “Blinding Lights”, “Fairuz”)" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn primary" type="submit" disabled={loading || busy}>{loading ? 'Searching…' : 'Search'}</button>
      </form>
      <div className="hint" style={{ marginTop: 8 }}>Searches the public iTunes catalog and analyzes the official 30-second preview. For a full track, upload the file instead.</div>
      {error && <div className="error" style={{ marginTop: 10 }}>{error}</div>}
      {results.length > 0 && (
        <div className="results">
          {results.map((r) => (
            <button key={r.id} className="result" onClick={() => pick(r)} disabled={busy || fetching !== null}>
              {r.artworkUrl ? <img src={r.artworkUrl} alt="" /> : <div style={{ width: 48, height: 48 }} />}
              <div className="meta">
                <div style={{ fontWeight: 600 }}>{r.title}</div>
                <div className="muted">{r.artist}{r.album ? ` · ${r.album}` : ''}</div>
              </div>
              <span className="chip">{fetching === r.id ? 'Loading…' : 'Analyze'}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
