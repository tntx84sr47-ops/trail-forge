/* LIVEOPS VQ3: the report inbox on the Node server (server/world/node-server.ts). Files under <TF_DATA>/reports. */
import type http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { MAX_BODY, REPORT_CORS, handleReport, isReportPath, type ReportKV } from './report-store.ts';

export function fileKV(dir: string): ReportKV {
  fs.mkdirSync(dir, { recursive: true });
  const file = (k: string) => path.join(dir, k.replace(/[^a-zA-Z0-9_-]/g, '_') + '.json');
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

/** crypto-backed 0 ≤ x < 1 */
export const cryptoRand = (): number => randomBytes(4).readUInt32BE(0) / 2 ** 32;

/** Serve /report and /reports; returns false for any other path. One request at a time (the index is one file). */
export function reportRoute(kv: ReportKV, token = process.env.REPORTS_TOKEN ?? ''): (req: http.IncomingMessage, res: http.ServerResponse) => boolean {
  let chain: Promise<unknown> = Promise.resolve();
  return (req, res) => {
    const url = req.url ?? '/';
    if (!isReportPath(url.split('?')[0]!)) return false;
    if (req.method === 'OPTIONS') {
      res.writeHead(204, REPORT_CORS);
      res.end();
      return true;
    }
    let body = '';
    let tooBig = false;
    req.setEncoding('utf8');
    req.on('data', (c: string) => {
      if (tooBig) return;
      body += c;
      if (body.length > MAX_BODY + 1) {
        tooBig = true;
        body = body.slice(0, MAX_BODY + 1);
      }
    });
    req.on('end', () => {
      chain = chain.then(async () => {
        const headers: Record<string, string | undefined> = {};
        for (const [k, v] of Object.entries(req.headers)) headers[k] = Array.isArray(v) ? v[0] : v;
        const out = await handleReport({ method: req.method ?? 'GET', path: url, headers, body }, kv, { now: Date.now, rand: cryptoRand, token });
        res.writeHead(out.status, { 'content-type': out.type, 'cache-control': 'no-store', ...REPORT_CORS });
        res.end(out.body);
      }).catch(() => {
        res.writeHead(500, REPORT_CORS);
        res.end('{"ok":false,"error":"server"}');
      });
    });
    return true;
  };
}
