/* QA-INBOX-1 (LIVEOPS): HTTP routes of the QA inbox, the same for the Cloudflare Durable Object and the Node server.
   POST   /qa/submit             JSON QaSubmit                 → 201 { ok, code, at, keepDays }
   GET    /qa/r/<code>           the report (JSON, no shot)    → 200 QaRecord | 404
   GET    /qa/r/<code>/shot.jpg  the screenshot                → 200 image/jpeg | 404
   DELETE /qa/r/<code>           header x-qa-device: <key>     → 200 | 404 (only the sender's device)
   GET    /qa/list?limit=N       Authorization: Bearer <token> → 200 { list } | 403 (no token configured / wrong token)
   GET    /qa/health                                            → 200 { ok, count, bytes, limits }  (numbers only) */
import { QA_LIMITS, QaInbox, type QaErr } from '../../shared/qa-inbox.ts';

export const QA_CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization, x-qa-device',
  'access-control-max-age': '86400',
};

export type QaReq = { method: string; path: string; query: URLSearchParams; header(name: string): string | null; body(): Promise<string> };
export type QaRes = { status: number; headers: Record<string, string>; body: string | Uint8Array };

const STATUS: Record<QaErr, number> = { bad_json: 400, bad_version: 400, bad_device: 400, empty: 400, bad_shot: 400, too_big: 413, rate_device: 429, rate_day: 429 };

const json = (status: number, v: unknown): QaRes => ({ status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...QA_CORS }, body: JSON.stringify(v) });

function b64ToBytes(b64: string): Uint8Array {
  const g = globalThis as { Buffer?: { from(s: string, e: string): Uint8Array }; atob?: (s: string) => string };
  if (g.Buffer) return new Uint8Array(g.Buffer.from(b64, 'base64'));
  return Uint8Array.from(g.atob!(b64), (c) => c.charCodeAt(0));
}

/** Constant-time compare (the token is short; this only avoids an obvious timing side channel). */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export function isQaPath(path: string): boolean {
  return path === '/qa' || path.startsWith('/qa/');
}

export async function handleQa(inbox: QaInbox, req: QaReq, opts: { readToken?: string } = {}): Promise<QaRes> {
  const { method, path } = req;
  if (method === 'OPTIONS') return { status: 204, headers: { ...QA_CORS }, body: '' };
  if (path === '/qa/health' && method === 'GET') {
    return json(200, { ok: true, ...(await inbox.stats()), list: !!opts.readToken, limits: QA_LIMITS });
  }
  if (path === '/qa/submit' && method === 'POST') {
    const text = await req.body();
    if (text.length > QA_LIMITS.bodyMax) return json(413, { ok: false, err: 'too_big' });
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return json(400, { ok: false, err: 'bad_json' });
    }
    const r = await inbox.submit(raw);
    return r.ok ? json(201, r) : json(STATUS[r.err], r);
  }
  if (path === '/qa/list' && method === 'GET') {
    const auth = (req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!opts.readToken) return json(403, { ok: false, err: 'list_disabled' });
    if (!same(auth, opts.readToken)) return json(403, { ok: false, err: 'bad_token' });
    return json(200, { ok: true, list: await inbox.list(Number(req.query.get('limit')) || 50) });
  }
  const m = /^\/qa\/r\/([A-Za-z0-9-]{8,14})(\/shot\.jpg)?$/.exec(path);
  if (m) {
    const code = m[1]!;
    if (m[2] && method === 'GET') {
      const b64 = await inbox.shot(code);
      if (!b64) return json(404, { ok: false, err: 'not_found' });
      return { status: 200, headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600', ...QA_CORS }, body: b64ToBytes(b64) };
    }
    if (!m[2] && method === 'GET') {
      const rec = await inbox.get(code);
      return rec ? json(200, rec) : json(404, { ok: false, err: 'not_found' });
    }
    if (!m[2] && method === 'DELETE') {
      return (await inbox.remove(code, req.header('x-qa-device'))) ? json(200, { ok: true }) : json(404, { ok: false, err: 'not_found' });
    }
  }
  return json(404, { ok: false, err: 'no_route' });
}
