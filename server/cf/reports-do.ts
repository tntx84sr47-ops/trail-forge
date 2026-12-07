/* LIVEOPS VQ3: the report inbox as its own Durable Object (TFReports), apart from the game hub (TFHub), so a burst of
   reports never touches the rooms and the hub's storage. Logic: server/reports/report-store.ts. */
import { REPORT_CORS, handleReport, type ReportKV } from '../reports/report-store.ts';

interface ReportsEnv {
  /** Owner token for listing (`wrangler secret put REPORTS_TOKEN`). Unset = reports are read by their code only. */
  REPORTS_TOKEN?: string;
}

const CHUNK = 100_000; // DO values stay far below the per-key limit (a report with a screenshot is up to ~280 KB)

function chunkedKV(storage: DurableObjectStorage): ReportKV {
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

const rand = (): number => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

export class TFReports implements DurableObject {
  private kv: ReportKV;
  constructor(
    private ctx: DurableObjectState,
    private env: ReportsEnv,
  ) {
    this.kv = chunkedKV(ctx.storage);
  }

  async fetch(req: Request): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: REPORT_CORS });
    const url = new URL(req.url);
    const headers: Record<string, string> = {};
    req.headers.forEach((v, k) => (headers[k.toLowerCase()] = v));
    const body = req.method === 'POST' ? await req.text() : undefined;
    // One request at a time: the index is a single value (blockConcurrencyWhile also orders the writes).
    const out = await this.ctx.blockConcurrencyWhile(() =>
      handleReport({ method: req.method, path: url.pathname + url.search, headers, ...(body !== undefined ? { body } : {}) }, this.kv, { now: Date.now, rand, token: this.env.REPORTS_TOKEN ?? '' }),
    );
    return new Response(out.body, { status: out.status, headers: { 'content-type': out.type, 'cache-control': 'no-store', ...REPORT_CORS } });
  }
}
