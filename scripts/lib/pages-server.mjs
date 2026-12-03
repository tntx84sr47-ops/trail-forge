/* Static server that behaves like GitHub Pages, for the load measurements (scripts/measure-load.mjs).
 *
 * - The build is served under /trail-forge/ (dist/game → /trail-forge/game/), as on Pages.
 * - HTTP/2 over TLS (self-signed, generated with openssl on start) like Pages; HTTP/1.1 when openssl is absent.
 * - Text types are gzip-compressed, binaries go as is; Cache-Control: max-age=600, ETag / 304.
 * - Throttling is done HERE, not in DevTools: DevTools throttling does not apply to fetches made by the
 *   service worker, and the server is the one place that sees every byte. Each response waits `latencyMs`
 *   before its first byte; all responses share one `bytesPerSec` pipe (fair round-robin, 8 ms ticks).
 * - `stats()` → bytes on the wire and request count per path since the last `resetStats()`.
 */
import { createServer as createH1 } from 'node:http';
import { createSecureServer } from 'node:http2';
import { readFileSync, statSync, existsSync, mkdtempSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';

export const PAGES_PREFIX = '/trail-forge/';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ktx2': 'image/ktx2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};
const GZIP = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.map', '.wasm', '.txt', '.md', '.gltf']);

/** DevTools presets (Chrome 128+): latency ×2.75 / ×3.75 and bandwidth ×0.9 are DevTools' own multipliers. */
export const PROFILES = {
  none: { latencyMs: 0, bytesPerSec: 0 },
  fast4g: { latencyMs: 60 * 2.75, bytesPerSec: ((9 * 1000 * 1000) / 8) * 0.9 },
  slow4g: { latencyMs: 150 * 3.75, bytesPerSec: ((1.6 * 1000 * 1000) / 8) * 0.9 },
};

function selfSigned() {
  const dir = mkdtempSync(join(tmpdir(), 'tf-cert-'));
  const key = join(dir, 'key.pem');
  const cert = join(dir, 'cert.pem');
  const r = spawnSync(
    'openssl',
    ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'],
    { stdio: 'ignore' },
  );
  if (r.status !== 0) return null;
  // SPKI hash for Chrome's --ignore-certificate-errors-spki-list: the cert then counts as valid, so the HTTP
  // cache and the service worker behave as on a real HTTPS site (with a plain cert error Chrome caches nothing).
  const spki = spawnSync('sh', ['-c', `openssl x509 -in '${cert}' -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64`], {
    encoding: 'utf8',
  }).stdout.trim();
  return { key: readFileSync(key), cert: readFileSync(cert), spki };
}

/** One shared downstream pipe. */
class Pipe {
  constructor() {
    this.rate = 0;
    this.queue = []; // { res, buf, off, done }
    this.timer = null;
  }
  send(res, buf, done) {
    if (!this.rate) {
      res.end(buf);
      done();
      return;
    }
    this.queue.push({ res, buf, off: 0, done });
    if (!this.timer) this.timer = setInterval(() => this.tick(), 8);
  }
  tick() {
    let budget = (this.rate * 8) / 1000;
    while (budget >= 1 && this.queue.length) {
      const share = Math.max(1024, Math.floor(budget / this.queue.length));
      for (let i = 0; i < this.queue.length && budget >= 1; i++) {
        const j = this.queue[i];
        if (j.res.destroyed || j.res.closed) {
          j.off = j.buf.length;
        } else {
          const n = Math.min(share, j.buf.length - j.off, Math.floor(budget));
          if (n > 0) j.res.write(j.buf.subarray(j.off, j.off + n));
          j.off += n;
          budget -= n;
        }
        if (j.off >= j.buf.length) {
          if (!j.res.destroyed) j.res.end();
          j.done();
          this.queue.splice(i--, 1);
        }
      }
      if (share * this.queue.length > budget) break;
    }
    if (!this.queue.length) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export async function startPagesServer(dist, opts = {}) {
  const gzCache = new Map();
  const pipe = new Pipe();
  let latencyMs = 0;
  let stats = new Map();
  let inflight = 0;
  let lastActivity = Date.now();
  const count = (path, bytes) => {
    inflight--;
    lastActivity = Date.now();
    const s = stats.get(path) ?? { bytes: 0, requests: 0 };
    s.bytes += bytes;
    s.requests++;
    stats.set(path, s);
  };

  const handler = (req, res) => {
    const url = new URL(req.url, 'http://x');
    let path = decodeURIComponent(url.pathname);
    inflight++;
    lastActivity = Date.now();
    const reply = (status, headers, body) => {
      const buf = body ? (Buffer.isBuffer(body) ? body : Buffer.from(body)) : Buffer.alloc(0);
      const headerBytes = 200; // rough size of a response header block on the wire
      setTimeout(() => {
        if (res.destroyed || res.closed) {
          count(path, 0);
          return;
        }
        res.writeHead(status, headers);
        if (req.method === 'HEAD') {
          res.end();
          count(path, headerBytes);
          return;
        }
        pipe.send(res, buf, () => count(path, buf.length + headerBytes));
      }, latencyMs);
    };
    if (!path.startsWith(PAGES_PREFIX)) return reply(404, {}, 'not under ' + PAGES_PREFIX);
    const rel = normalize(path.slice(PAGES_PREFIX.length)).replace(/^(\.\.[/\\])+/, '');
    let file = join(dist, rel);
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!url.pathname.endsWith('/')) return reply(301, { Location: url.pathname + '/' + url.search });
      file = join(file, 'index.html');
    }
    if (!existsSync(file)) return reply(404, {}, '404');
    const st = statSync(file);
    const ext = extname(file).toLowerCase();
    const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    const headers = {
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': 'max-age=600',
      etag,
      'access-control-allow-origin': '*',
    };
    if (req.headers['if-none-match'] === etag) return reply(304, headers);
    const gz = GZIP.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    let body;
    if (gz) {
      body = gzCache.get(file + etag);
      if (!body) gzCache.set(file + etag, (body = gzipSync(readFileSync(file), { level: 6 })));
      headers['content-encoding'] = 'gzip';
      headers.vary = 'Accept-Encoding';
    } else body = readFileSync(file);
    headers['content-length'] = body.length;
    reply(200, headers, body);
  };

  const tls = opts.http1 ? null : selfSigned();
  const server = tls ? createSecureServer({ key: tls.key, cert: tls.cert, allowHTTP1: true }, handler) : createH1(handler);
  await new Promise((r) => server.listen(opts.port ?? 0, '127.0.0.1', r));
  const port = server.address().port;
  const api = {
    url: `${tls ? 'https' : 'http'}://127.0.0.1:${port}${PAGES_PREFIX}`,
    port,
    secure: !!tls,
    /** Chrome flags that make the self-signed cert trusted */
    chromeArgs: tls ? [`--ignore-certificate-errors-spki-list=${tls.spki}`] : [],
    setProfile(p) {
      const prof = typeof p === 'string' ? PROFILES[p] : p;
      latencyMs = prof.latencyMs;
      pipe.rate = prof.bytesPerSec;
    },
    resetStats() {
      stats = new Map();
    },
    stats() {
      return stats;
    },
    /** requests still being answered, and ms since the last request started or finished */
    activity() {
      return { inflight, quietMs: Date.now() - lastActivity };
    },
    close: () =>
      new Promise((r) => {
        server.close(() => r());
        setTimeout(r, 500);
      }),
  };
  api.setProfile(opts.profile ?? 'none');
  return api;
}
