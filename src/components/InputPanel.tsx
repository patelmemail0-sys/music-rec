import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { AudioSource } from '../types';
import { Recorder, type LiveReading } from '../audio/recorder';
import { searchSongs, fetchPreview, type SongResult } from '../search/itunes';
import { midiToName, formatCents } from '../theory/pitch';
import { Segmented, type SegOption } from './Segmented';
import { Icon } from './Icon';

type Tab = 'upload' | 'record' | 'search';
const TABS: SegOption<Tab>[] = [
  { value: 'upload', label: 'Upload audio', icon: <Icon name="upload" size={15} /> },
  { value: 'record', label: 'Record live', icon: <Icon name="mic" size={15} /> },
  { value: 'search', label: 'Search a song', icon: <Icon name="search" size={15} /> },
];

interface Props { onSource: (s: AudioSource) => void; busy: boolean; onCancel?: () => void }

export function InputPanel({ onSource, busy, onCancel }: Props) {
  const [tab, setTab] = useState<Tab>('upload');
  return (
    <section className="panel input-panel" aria-label="Choose a sound source">
      <div className="panel-head">
        <h2>{onCancel ? 'Analyze something else' : 'Choose a sound source'}</h2>
        <div className="row">
          <span className="sub">MP3, WAV, M4A or OGG upload, the microphone, or any song by search.</span>
          {onCancel && <button className="btn ghost sm" onClick={onCancel}><Icon name="close" size={14} />Cancel</button>}
        </div>
      </div>
      <Segmented options={TABS} value={tab} onChange={setTab} ariaLabel="Sound source" />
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
      aria-label="Drop an audio file here, or press Enter to browse"
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
    >
      <input ref={inputRef} type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.webm" onChange={(e) => handle(e.target.files?.[0])} disabled={busy} />
      <div className="dz-icon" aria-hidden="true"><Icon name="upload" size={22} /></div>
      <div className="dz-title">Drop an audio file here, or click to browse</div>
      <div className="dz-note">Nothing leaves your device. Long files are analyzed up to ten minutes in.</div>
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

  const voiced = reading.midi !== null;
  const cents = voiced ? (reading.midi! - Math.round(reading.midi!)) * 100 : 0;
  const noteText = voiced ? midiToName(reading.midi!) : '—';
  const inTune = voiced && Math.abs(cents) < 8;

  return (
    <div className="record">
      <div className="hint">Sing, hum, or play an instrument. The tuner shows the note it hears; stop to analyze the whole take. A key or a raga takes at least a minute.</div>
      <div className="tuner">
        <div className="tuner-note" aria-live="polite" aria-atomic="true">
          {noteText}{voiced && <small>{formatCents(cents)}</small>}
        </div>
        <div>
          <div className="gauge" aria-hidden="true">
            <div className={`gauge-needle ${inTune ? 'in-tune' : ''} ${voiced ? '' : 'silent'}`} style={{ '--c': Math.max(-50, Math.min(50, cents)) } as CSSProperties} />
          </div>
          <div className="gauge-ticks" aria-hidden="true"><span>−50¢</span><span>flat</span><span>0</span><span>sharp</span><span>+50¢</span></div>
          <div className="meter" style={{ marginTop: 10 }} aria-hidden="true"><div className="meter-fill" style={{ transform: `scaleX(${Math.min(1, reading.level)})` }} /></div>
        </div>
      </div>
      <div className="row">
        {!recording ? (
          <button className="btn primary" onClick={start} disabled={busy}><Icon name="record" size={14} />Start recording</button>
        ) : (
          <button className="btn danger" onClick={stop}><Icon name="stop" size={14} />Stop and analyze<span className="mono">{seconds}s</span></button>
        )}
      </div>
      {error && <div className="notice error" role="alert">{error}</div>}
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
    catch (e) { setError(e instanceof Error ? e.message : 'Search failed'); }
    finally { setLoading(false); }
  };
  const pick = async (r: SongResult) => {
    setFetching(r.id); setError(null);
    try {
      const blob = await fetchPreview(r);
      onSource({ kind: 'search', name: r.title, subtitle: r.artist, blob, url: URL.createObjectURL(blob), artworkUrl: r.artworkUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not fetch preview');
    } finally { setFetching(null); }
  };

  return (
    <div>
      <form className="search-row" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <label className="sr-only" htmlFor="song-search">Song title or artist</label>
        <input id="song-search" type="search" placeholder="Song title, artist… “Tum Hi Ho”, “Blinding Lights”, “Fairuz”" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        <button className="btn primary" type="submit" disabled={loading || busy}><Icon name="search" size={15} />{loading ? 'Searching…' : 'Search'}</button>
      </form>
      <div className="hint" style={{ marginTop: 10 }}>Searches the public iTunes catalog and analyzes the official preview: usually 90 seconds in the desktop app, 30 seconds in a browser. For a full track, upload the file instead.</div>
      {error && <div className="notice error" role="alert" style={{ marginTop: 10 }}>{error}</div>}
      {results && results.length === 0 && <div className="notice" role="status" style={{ marginTop: 10 }}>Nothing found for “{q.trim()}”. Try the artist’s name or a shorter title.</div>}
      {results && results.length > 0 && (
        <div className="results">
          {results.map((r) => (
            <button key={r.id} className="result" onClick={() => pick(r)} disabled={busy || fetching !== null} aria-busy={fetching === r.id}>
              {r.artworkUrl ? <img src={r.artworkUrl} alt="" loading="lazy" width={48} height={48} /> : <div className="art" aria-hidden="true"><Icon name="note" size={18} /></div>}
              <div className="meta">
                <div style={{ fontWeight: 500 }}>{r.title}</div>
                <div className="muted">{r.artist}{r.album ? ` · ${r.album}` : ''}</div>
              </div>
              <span className="go" aria-hidden="true">{fetching === r.id ? <span className="mono" style={{ fontSize: '.7rem' }}>…</span> : <Icon name="arrowRight" size={15} />}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
