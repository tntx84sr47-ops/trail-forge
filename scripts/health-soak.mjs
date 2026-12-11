/* ==== LIVEOPS ==== S-2ba4ab4: server deploy health soak.
   The hub's 50 ms pump only runs while someone is connected (Cloudflare: server/cf/worker.ts start/stop), so a
   freshly deployed server with nobody on it always says pumpGapMs 0. This keeps ONE WebSocket open for a while
   (no hello, no room: it touches nobody's world), then reads /health twice and judges pumpGapMs, the real time
   between pump steps (smoothed; healthy ≈ 50). Over the limit on BOTH reads = the server is too slow → exit 1.
   0 on both = the pump never ran (cannot judge) → a warning, never a red.
   Usage: node scripts/health-soak.mjs <server-url> [soakSeconds=20] [maxGapMs=100] */

export const MAX_GAP_MS = 100;
export const SOAK_S = 20;

/** 'ok' | 'slow' | 'idle' from the pumpGapMs of the reads taken after the soak. */
export function judge(gaps, max = MAX_GAP_MS) {
  const g = gaps.map((x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0));
  if (g.length === 0 || g.every((x) => x === 0)) return 'idle';
  if (g.every((x) => x > max)) return 'slow';
  return 'ok';
}

/** ws(s)://host/tf-ws from the server's http(s) address. */
export function wsUrl(base) {
  const u = new URL(base);
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  u.pathname = '/tf-ws';
  u.search = '';
  return u.toString();
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function soak(base, soakS = SOAK_S, max = MAX_GAP_MS, log = console.log) {
  // Node 22 has WebSocket built in; Node 20 (the nightly job) does not: the server's own `ws` package then.
  const WS = globalThis.WebSocket ?? (await import('ws')).default;
  const ws = new WS(wsUrl(base));
  await new Promise((ok, bad) => {
    ws.addEventListener('open', ok, { once: true });
    ws.addEventListener('error', () => bad(new Error('websocket did not open')), { once: true });
  });
  const ping = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'ping' })), 5000);
  const gaps = [];
  try {
    await wait(soakS * 1000);
    for (let i = 0; i < 2; i++) {
      if (i) await wait(5000);
      const h = await (await fetch(new URL('/health', base), { headers: { 'cache-control': 'no-store' } })).json();
      log(`health soak read ${i + 1}: pumpGapMs ${h.pumpGapMs}, pumpAvgMs ${h.pumpAvgMs}, pumps ${h.pumps}, busyMin24h ${h.busyMin24h ?? '—'}, busyMax24h ${h.busyMax24h ?? '—'}`); // S-031adc7
      gaps.push(h.pumpGapMs);
    }
  } finally {
    clearInterval(ping);
    ws.close();
  }
  return { verdict: judge(gaps, max), gaps };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [base, s, m] = process.argv.slice(2);
  if (!base) {
    console.log('::warning::health soak: no server address, skipped');
    process.exit(0);
  }
  const max = Number(m) || MAX_GAP_MS;
  soak(base, Number(s) || SOAK_S, max)
    .then(({ verdict, gaps }) => {
      if (verdict === 'slow') {
        console.log(`::error::server too slow after the deploy: pumpGapMs ${gaps.join(', ')} > ${max} (healthy ≈ 50)`);
        process.exit(1);
      }
      if (verdict === 'idle') console.log('::warning::health soak: the pump did not run (pumpGapMs 0), cannot judge');
      else console.log(`health soak ok: pumpGapMs ${gaps.join(', ')} ≤ ${max} on at least one read`);
    })
    .catch((e) => {
      // network trouble is not a slow server: the existing commit check already proved the deploy answers
      console.log(`::warning::health soak could not run: ${e.message}`);
    });
}
