/**
 * Song search via the iTunes Search API (no key needed). Its previews are 30 seconds long and can be fetched and analyzed
 * in the browser. The desktop app can get a longer one, see electron/long-preview.cjs.
 */
export interface SongResult {
  id: number;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  previewUrl: string;
  durationMs: number;
}

const DIRECT = 'https://itunes.apple.com/search';
const DEV_PROXY = '/api/itunes/search';

interface ItunesTrack {
  trackId: number; trackName: string; artistName: string; collectionName?: string;
  artworkUrl100?: string; previewUrl?: string; trackTimeMillis?: number;
}

function mapResults(json: { results?: ItunesTrack[] }): SongResult[] {
  return (json.results ?? [])
    .filter((r) => !!r.previewUrl)
    .map((r) => ({
      id: r.trackId,
      title: r.trackName,
      artist: r.artistName,
      album: r.collectionName ?? '',
      artworkUrl: (r.artworkUrl100 ?? '').replace('100x100', '200x200'),
      previewUrl: r.previewUrl!,
      durationMs: r.trackTimeMillis ?? 0,
    }));
}

function jsonp(url: string, timeoutMs = 10000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const cb = `__itunes_cb_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const script = document.createElement('script');
    const timer = window.setTimeout(() => { cleanup(); reject(new Error('Search timed out')); }, timeoutMs);
    const cleanup = () => { window.clearTimeout(timer); delete (window as unknown as Record<string, unknown>)[cb]; script.remove(); };
    (window as unknown as Record<string, unknown>)[cb] = (data: unknown) => { cleanup(); resolve(data); };
    script.onerror = () => { cleanup(); reject(new Error('Search request failed')); };
    script.src = `${url}&callback=${cb}`;
    document.head.appendChild(script);
  });
}

function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { signal: ctrl.signal }).finally(() => window.clearTimeout(timer));
}

export async function searchSongs(query: string, limit = 12): Promise<SongResult[]> {
  const q = `term=${encodeURIComponent(query)}&media=music&entity=song&limit=${limit}`;
  // 1) Same-origin dev proxy, 2) direct fetch (CORS), 3) JSONP fallback.
  const attempts: Array<() => Promise<unknown>> = [
    async () => { const r = await fetchWithTimeout(`${DEV_PROXY}?${q}`, 6000); if (!r.ok) throw new Error(String(r.status)); return r.json(); },
    async () => { const r = await fetchWithTimeout(`${DIRECT}?${q}`, 8000); if (!r.ok) throw new Error(String(r.status)); return r.json(); },
    () => jsonp(`${DIRECT}?${q}`, 8000),
  ];
  let lastErr: unknown = null;
  for (const attempt of attempts) {
    try {
      const json = (await attempt()) as { results?: ItunesTrack[] };
      if (json && Array.isArray(json.results)) return mapResults(json);
    } catch (e) { lastErr = e; }
  }
  throw new Error(`Song search failed${lastErr instanceof Error ? `: ${lastErr.message}` : ''}`);
}

/** Downloads the longest preview there is for analysis. Throws a readable error on CORS failure. */
export async function fetchPreview({ id, previewUrl: url }: SongResult): Promise<Blob> {
  try {
    // A static host answers with a 404 or with its own page, and some songs have no longer preview.
    try {
      const long = await fetchWithTimeout(`/api/long-preview?id=${id}`, 25000);
      if (long.ok && (long.headers.get('content-type') ?? '').startsWith('audio')) return await long.blob();
    } catch { /* fall through to the short preview */ }
    // The desktop app and the dev server forward previews through /api/preview (no CORS);
    // a static host answers 404 there, so the direct download is the fallback.
    try {
      const viaProxy = await fetchWithTimeout(`/api/preview?url=${encodeURIComponent(url)}`, 20000);
      if (viaProxy.ok && (viaProxy.headers.get('content-type') ?? '').startsWith('audio')) return await viaProxy.blob();
    } catch { /* fall through to the direct download */ }
    const r = await fetchWithTimeout(url, 20000);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.blob();
  } catch (e) {
    throw new Error(`Could not download the preview for analysis (${e instanceof Error ? e.message : 'network error'}). You can still play it, or download the song and upload the file.`);
  }
}
