/* QA-INBOX-1 (LIVEOPS): the QA inbox on the Node server (npm run server:tf2): files under <TF_DATA>/qa/.
   The list route opens only when QA_READ_TOKEN is set in the environment. */
import type http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { QA_LIMITS, QaInbox, type QaStore } from '../../shared/qa-inbox.ts';
import { handleQa, isQaPath, QA_CORS } from './qa-http.ts';

export function fileQaStore(dir: string): QaStore {
  fs.mkdirSync(dir, { recursive: true });
  const file = (k: string) => path.join(dir, k.replace(/[^a-zA-Z0-9_-]/g, '_') + '.txt');
  return {
    async get(k) {
      try {
        return fs.readFileSync(file(k), 'utf8');
      } catch {
        return undefined;
      }
    },
    async put(k, v) {
      fs.writeFileSync(file(k) + '.tmp', v);
      fs.renameSync(file(k) + '.tmp', file(k));
    },
    async del(k) {
      fs.rmSync(file(k), { force: true });
    },
  };
}

function readBody(req: http.IncomingMessage, max: number): Promise<string | null> {
  return new Promise((resolve) => {
    const parts: Buffer[] = [];
    let n = 0;
    let over = false;
    req.on('data', (c: Buffer) => {
      n += c.length;
      if (n > max) over = true;
      else parts.push(c);
    });
    req.on('end', () => resolve(over ? null : Buffer.concat(parts).toString('utf8')));
    req.on('error', () => resolve(null));
  });
}

/** Mount: `if (qa.route(req, res)) return;` at the top of the HTTP handler. */
export function nodeQaInbox(dataDir: string, readToken = process.env.QA_READ_TOKEN || '') {
  const inbox = new QaInbox(fileQaStore(path.join(dataDir, 'qa')));
  const timer = setInterval(() => void inbox.gc().catch(() => {}), 6 * 3600_000);
  timer.unref?.();
  return {
    inbox,
    route(req: http.IncomingMessage, res: http.ServerResponse): boolean {
      const u = new URL(req.url ?? '/', 'http://x');
      if (!isQaPath(u.pathname)) return false;
      void (async () => {
        let tooBig = false;
        const out = await handleQa(
          inbox,
          {
            method: req.method ?? 'GET',
            path: u.pathname,
            query: u.searchParams,
            header: (h) => {
              const v = req.headers[h.toLowerCase()];
              return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
            },
            body: async () => {
              const b = await readBody(req, QA_LIMITS.bodyMax);
              if (b === null) tooBig = true;
              return b ?? 'x'.repeat(QA_LIMITS.bodyMax + 1);
            },
          },
          { readToken },
        ).catch(() => ({ status: 500, headers: { 'content-type': 'application/json', ...QA_CORS }, body: '{"ok":false,"err":"server"}' }));
        res.writeHead(out.status, out.headers);
        res.end(out.body);
        if (tooBig) req.destroy();
      })();
      return true;
    },
  };
}
