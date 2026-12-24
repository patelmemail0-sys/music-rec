/**
 * Apple's search API only knows a song's 30-second preview. The song's public page names a longer one, usually 90 seconds,
 * in the data it publishes for search engines. Browsers may not read that page from another site, so only the desktop app
 * can. The page is not a promised interface: whatever goes wrong, the answer is null and the short preview is used.
 */
const CONTENT = /"contentUrl":"(https:\/\/audio-ssl\.itunes\.apple\.com\/[^"\\]+\.m4a)"/;

async function longPreviewUrl(id) {
  if (!/^\d{1,15}$/.test(id)) return null;
  try {
    const r = await fetch(`https://music.apple.com/us/song/${id}`, { headers: { 'user-agent': 'MusicRec/1.0', accept: 'text/html' }, signal: AbortSignal.timeout(6000) });
    return r.ok ? (CONTENT.exec(await r.text())?.[1] ?? null) : null;
  } catch {
    return null;
  }
}

module.exports = { longPreviewUrl };
