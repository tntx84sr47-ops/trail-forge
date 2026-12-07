/* QA-INBOX-1 (LIVEOPS): the QA inbox as its own Durable Object (one instance, "inbox"), separate from the game hub so a
   report upload never waits on a room pump and a hub restart never touches reports.
   Worker secret QA_READ_TOKEN (optional) opens GET /qa/list for the studio: `npx wrangler secret put QA_READ_TOKEN --config server/cf/wrangler.toml`. */
import { QaInbox, type QaStore } from '../../shared/qa-inbox.ts';
import { handleQa, QA_CORS } from '../world/qa-http.ts';

export interface QaEnv {
  QA?: DurableObjectNamespace;
  QA_READ_TOKEN?: string;
}

const CHUNK = 100_000; // far below the per-value limit; a 400 KB shot is ~6 chunks of base64
const DAY = 24 * 3600_000;

function chunked(storage: DurableObjectStorage): QaStore {
  return {
    async get(key) {
      const n = await storage.get<number>(key + '#n');
      if (n === undefined) return undefined;
      const parts = await storage.get<string>(Array.from({ length: n }, (_, i) => `${key}#${i}`));
      return Array.from({ length: n }, (_, i) => parts.get(`${key}#${i}`) ?? '').join('');
    },
    async put(key, value) {
      const old = (await storage.get<number>(key + '#n')) ?? 0;
      const n = Math.max(1, Math.ceil(value.length / CHUNK));
      const entries: Record<string, string | number> = { [key + '#n']: n };
      for (let i = 0; i < n; i++) entries[`${key}#${i}`] = value.slice(i * CHUNK, (i + 1) * CHUNK);
      await storage.put(entries);
      if (old > n) await storage.delete(Array.from({ length: old - n }, (_, i) => `${key}#${n + i}`));
    },
    async del(key) {
      const n = await storage.get<number>(key + '#n');
      if (n === undefined) return;
      await storage.delete([key + '#n', ...Array.from({ length: n }, (_, i) => `${key}#${i}`)]);
    },
  };
}

export class TFQaInbox implements DurableObject {
  private inbox: QaInbox;

  constructor(
    private ctx: DurableObjectState,
    private env: QaEnv,
  ) {
    this.inbox = new QaInbox(chunked(ctx.storage));
  }

  async alarm() {
    await this.inbox.gc();
    await this.ctx.storage.setAlarm(Date.now() + DAY);
  }

  async fetch(req: Request): Promise<Response> {
    if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(Date.now() + DAY);
    const url = new URL(req.url);
    const out = await handleQa(
      this.inbox,
      { method: req.method, path: url.pathname, query: url.searchParams, header: (h) => req.headers.get(h), body: () => req.text() },
      { readToken: this.env.QA_READ_TOKEN },
    );
    return new Response(out.status === 204 ? null : out.body, { status: out.status, headers: out.headers });
  }
}

/** Worker entry for /qa/*: preflight answered here (the game's CORS allows GET only), the rest goes to the inbox object. */
export async function routeQa(req: Request, env: QaEnv): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: QA_CORS });
  if (!env.QA) return new Response('{"ok":false,"err":"qa_off"}', { status: 503, headers: { 'content-type': 'application/json', ...QA_CORS } });
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > 700_000) return new Response('{"ok":false,"err":"too_big"}', { status: 413, headers: { 'content-type': 'application/json', ...QA_CORS } });
  return env.QA.get(env.QA.idFromName('inbox')).fetch(req);
}
