/* Trail Frontier — Cloudflare Workers + Durable Object adapter for the authoritative hub. Owner: Claude.
   One Durable Object ("main") hosts every family room — plenty for a family game, stays on the free plan. */
import { Hub, PROTOCOL, MAX_MEMBERS, EMPTY_ROOM_TTL_MS, type Store } from '../world/hub.ts';
import { routeQa, type QaEnv } from './qa-inbox-do.ts'; // ==== LIVEOPS ==== QA-INBOX-1
import { buildIdFromSha } from '../world/build-id.ts'; // ==== LIVEOPS ==== BUILD-ID
import { setCompanionFeature } from '../../shared/companion-feature.ts';
// LEAD (owner 2026-12-07): Jacqueline is off in the live rooms for now; saves keep her, she comes back when this is removed
setCompanionFeature(false);
export { TFQaInbox } from './qa-inbox-do.ts'; // ==== LIVEOPS ==== QA-INBOX-1

interface Env {
  HUB: DurableObjectNamespace;
  /** Set at deploy time: wrangler deploy --var TF_COMMIT:<sha>. */
  TF_COMMIT?: string;
  /** LEAD Q9: secret for /admin/* (set by the deploy workflow from the TF_ADMIN_TOKEN repo secret); unset = /admin is closed. */
  ADMIN_TOKEN?: string;
  /** LIVEOPS BUILD-ID: full commit sha, set by deploy-server.yml (--var TF_BUILD_SHA:<sha>); SAVE-SAFE-1 copies a world before a new build opens it. */
  TF_BUILD_SHA?: string;
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': '*' };
const SWEEP_MS = 6 * 3600 * 1000;

const CHUNK = 100_000; // keep each stored value far below the per-key limit

function chunkedStore(storage: DurableObjectStorage): Store {
  return {
    async get(key) {
      const n = await storage.get<number>(key + '#n');
      if (n === undefined) return undefined;
      const parts = await storage.get<string>(Array.from({ length: n }, (_, i) => `${key}#${i}`));
      return Array.from({ length: n }, (_, i) => parts.get(`${key}#${i}`) ?? '').join('');
    },
    async put(key, value) {
      const n = Math.max(1, Math.ceil(value.length / CHUNK));
      const entries: Record<string, string | number> = { [key + '#n']: n };
      for (let i = 0; i < n; i++) entries[`${key}#${i}`] = value.slice(i * CHUNK, (i + 1) * CHUNK);
      await storage.put(entries);
    },
    async del(key) {
      const n = await storage.get<number>(key + '#n');
      if (n === undefined) return;
      await storage.delete([key + '#n', ...Array.from({ length: n }, (_, i) => `${key}#${i}`)]);
    },
  };
}

export class TFHub implements DurableObject {
  private hub: Hub;
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;
  private open = 0;

  constructor(
    private ctx: DurableObjectState,
    private env: Env,
  ) {
    this.hub = new Hub(chunkedStore(ctx.storage), { build: buildIdFromSha(env.TF_BUILD_SHA) }); // LIVEOPS BUILD-ID: env, not process.env (no process in the worker)
    void ctx.blockConcurrencyWhile(async () => {
      await this.hub.init();
      await this.armSweep();
    });
  }

  /** Empty rooms are deleted after 24 h even when nobody connects: a periodic alarm sweeps them. */
  private async armSweep() {
    if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(Date.now() + SWEEP_MS);
  }
  async alarm() {
    await this.hub.gc();
    await this.ctx.storage.setAlarm(Date.now() + SWEEP_MS);
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') {
      const ap = new URL(req.url); // ==== LEAD ==== Q9: admin calls arrive here only after the worker checked the token
      if (ap.pathname === '/admin/copies') return adminJson(await this.hub.roomCopies(ap.searchParams.get('code') ?? ''));
      if (ap.pathname === '/admin/invariants') return adminJson({ ok: true, ...this.hub.watch.report() }); // ==== LIVEOPS ==== S-b7e4cd5 (token checked by the worker)
      if (ap.pathname === '/admin/vitals') return adminJson({ ok: true, ...this.hub.adminVitals() }); // ==== LIVEOPS ==== S-0d4f95d (token checked by the worker)
      if (ap.pathname === '/admin/restore' && req.method === 'POST') return adminJson(await this.hub.restoreRoom(ap.searchParams.get('code') ?? '', ap.searchParams.get('from') ?? ''));
      if (new URL(req.url).pathname === '/health') {
        const body = { ok: true, game: 'trail-frontier', protocol: PROTOCOL, commit: this.env.TF_COMMIT || 'dev', maxPlayers: MAX_MEMBERS, emptyRoomTtlHours: EMPTY_ROOM_TTL_MS / 3600000, ...this.hub.stats() };
        return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS } });
      }
      return new Response(`Trail Frontier server v2 ok ${JSON.stringify(this.hub.stats())}\n`, { headers: CORS });
    }
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    server.accept();
    const h = this.hub.accept({ send: (d) => server.send(d), close: (c, r) => server.close(c, r) });
    this.open++;
    this.start();
    server.addEventListener('message', (e) => void h.message(typeof e.data === 'string' ? e.data : ''));
    const gone = () => {
      h.close();
      this.open = Math.max(0, this.open - 1);
      if (this.open === 0) void this.hub.save().finally(() => this.stop());
    };
    server.addEventListener('close', (e) => {
      try {
        server.close(e.code === 1005 || e.code === 1006 ? 1000 : e.code, e.reason);
      } catch {
        /* already closed */
      }
      gone();
    });
    server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }

  private start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (this.busy) return;
      this.busy = true;
      this.hub.pump().catch((e) => console.warn('pump', (e as Error).message)).finally(() => (this.busy = false));
    }, 50);
  }
  private stop() {
    if (this.open === 0 && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/qa' || url.pathname.startsWith('/qa/')) return routeQa(req, env as Env & QaEnv); // ==== LIVEOPS ==== QA-INBOX-1
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname.startsWith('/admin/')) { // ==== LEAD ==== Q9 world copies / restore
      if (!env.ADMIN_TOKEN || !sameToken(req.headers.get('authorization') ?? '', 'Bearer ' + env.ADMIN_TOKEN)) return adminJson({ ok: false, err: 'bad_token' }, 403);
      return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
    }
    if (url.pathname === '/health' && req.headers.get('Upgrade') !== 'websocket') {
      // LEAD: `commit` = the version of THIS Worker (what a deploy just shipped); `hubCommit` = the version the long-lived Durable Object runs.
      // The object keeps the env it started with while players are connected, so after a deploy it can report the old commit for a while —
      // the CI health check was red although the deploy had succeeded (2026-12-07, ff05113).
      const res = await env.HUB.get(env.HUB.idFromName('main')).fetch(req);
      try {
        const body = (await res.json()) as Record<string, unknown>;
        return new Response(JSON.stringify({ ...body, commit: env.TF_COMMIT || 'dev', hubCommit: body.commit }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS } });
      } catch {
        return res;
      }
    }
    if (url.pathname.startsWith('/tf-ws') || url.pathname === '/') {
      return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
    }
    return new Response('not found', { status: 404 });
  },
};

// LEAD Q9: admin helpers
function adminJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
