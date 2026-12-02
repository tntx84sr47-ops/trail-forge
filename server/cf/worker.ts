/* Trail Frontier — Cloudflare Workers + Durable Object adapter for the authoritative hub. Owner: Claude.
   One Durable Object ("main") hosts every family room — plenty for a family game, stays on the free plan. */
import { Hub, type Store } from '../world/hub.ts';

interface Env {
  HUB: DurableObjectNamespace;
}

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
  };
}

export class TFHub implements DurableObject {
  private hub: Hub;
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;
  private open = 0;

  constructor(private ctx: DurableObjectState) {
    this.hub = new Hub(chunkedStore(ctx.storage));
    void ctx.blockConcurrencyWhile(() => this.hub.init());
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') {
      return new Response(`Trail Frontier server v2 ok ${JSON.stringify(this.hub.stats())}\n`);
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
    server.addEventListener('close', gone);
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
    if (url.pathname.startsWith('/tf-ws') || url.pathname === '/') {
      return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
    }
    return new Response('not found', { status: 404 });
  },
};
