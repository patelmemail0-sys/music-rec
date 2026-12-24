/**
 * Local HTTP server for the desktop app: serves the built web app from dist/ on 127.0.0.1
 * and forwards /api/itunes/*, /api/preview and /api/long-preview to Apple so song search and previews work
 * without CORS trouble. Plain Node, no dependencies; reads from inside app.asar when packaged.
 */
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const { longPreviewUrl } = require('./long-preview.cjs');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.wasm': 'application/wasm', '.map': 'application/json', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

const PREVIEW_HOSTS = /(^|\.)(apple\.com|mzstatic\.com)$/i;

function send(res, status, body, type) {
  res.writeHead(status, { 'content-type': type || 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
}

/** Forward a GET to an https URL and stream the answer back (status, type and body). */
function forward(res, target, extraHeaders = {}) {
  const req = https.get(target, { headers: { 'user-agent': 'MusicRec/1.0', accept: '*/*', ...extraHeaders } }, (up) => {
    if (up.statusCode && up.statusCode >= 300 && up.statusCode < 400 && up.headers.location) {
      up.resume();
      forward(res, new URL(up.headers.location, target).toString(), extraHeaders);
      return;
    }
    res.writeHead(up.statusCode || 502, {
      'content-type': up.headers['content-type'] || 'application/octet-stream',
      ...(up.headers['content-length'] ? { 'content-length': up.headers['content-length'] } : {}),
      'cache-control': 'no-store',
    });
    up.pipe(res);
  });
  req.setTimeout(15000, () => req.destroy(new Error('upstream timeout')));
  req.on('error', (e) => { if (!res.headersSent) send(res, 502, `Upstream request failed: ${e.message}`); else res.destroy(); });
}

/**
 * Start the server. root: the folder with index.html. Resolves with { port, close }.
 */
function startServer(root, host = '127.0.0.1') {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${host}`);
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

      if (url.pathname.startsWith('/api/itunes/')) {
        const rest = url.pathname.slice('/api/itunes'.length);
        return forward(res, `https://itunes.apple.com${rest}${url.search}`);
      }
      if (url.pathname === '/api/preview') {
        const target = url.searchParams.get('url') || '';
        let u;
        try { u = new URL(target); } catch { return send(res, 400, 'Bad preview URL'); }
        if (u.protocol !== 'https:' || !PREVIEW_HOSTS.test(u.hostname)) return send(res, 403, 'Preview host not allowed');
        return forward(res, u.toString());
      }
      if (url.pathname === '/api/long-preview') {
        const target = await longPreviewUrl(url.searchParams.get('id') || '');
        return target ? forward(res, target) : send(res, 404, 'No longer preview');
      }

      // Static files, with the SPA's index.html for anything that is not a file.
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.normalize(path.join(root, rel));
      if (!file.startsWith(root)) return send(res, 403, 'Forbidden');
      let target = file;
      let stat = null;
      try { stat = await fs.promises.stat(target); } catch { stat = null; }
      if (!stat || stat.isDirectory()) { target = path.join(root, 'index.html'); }
      const data = await fs.promises.readFile(target);
      const type = TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': type, 'content-length': data.length, 'cache-control': target.endsWith('index.html') ? 'no-store' : 'public, max-age=3600' });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (e) {
      send(res, 500, `Server error: ${e && e.message ? e.message : String(e)}`);
    }
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, host, () => {
      const addr = server.address();
      resolve({ port: addr.port, close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}

module.exports = { startServer };

// `node electron/server.cjs [dist]` runs it alone, for a quick check.
if (require.main === module) {
  const root = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist'));
  startServer(root).then(({ port }) => console.log(`Serving ${root} at http://127.0.0.1:${port}/`));
}
