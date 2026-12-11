/* ==== LIVEOPS ==== S-45b0bb6: nightly physics soak.
   For a room server started with TF_PHYS=1 (every room on Jolt). Opens ONE WebSocket, says hello and creates a
   TEMPORARY room (temp: true — the hub deletes it on its own), holds it for a while so the room's physics steps —
   walking its player in a slow square the whole time (S-f1aee25: the character controller really sweeps, not only
   stands; every move must be acked, a rejected move is red) — then reads /health twice:
   - physErrorRooms > 0 on any read → Jolt failed in the room → exit 1;
   - physSlowSteps > 0 on BOTH reads (the room's character step averages > 2 ms) → too slow → exit 1;
   - physWorlds 0 on both → the server has no physics (TF_PHYS=1 missing, or Jolt did not load) → exit 1: the soak
     would prove nothing.
   Only for a throw-away test server (the nightly's own): it makes a room. Never point it at the live server.
   Usage: node scripts/phys-soak.mjs <server-url> [soakSeconds=20] */
import { wsUrl } from './health-soak.mjs';

export const PROTOCOL = 2; // server/world/hub.ts PROTOCOL
export const SOAK_S = 20;

const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** 'ok' | 'error' | 'slow' | 'nophys' from the /health reads taken after the soak. */
export function judgePhys(reads) {
  if (reads.some((h) => n(h.physErrorRooms) > 0)) return 'error';
  if (reads.length === 0 || reads.every((h) => n(h.physWorlds) === 0)) return 'nophys';
  if (reads.every((h) => n(h.physSlowSteps) > 0)) return 'slow';
  return 'ok';
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** S-f1aee25: the move direction at time t (ms): a square, 4 s per side, so the player turns and keeps sweeping. */
export function squareDir(t) {
  const side = Math.floor(t / 4000) % 4;
  return [{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 }][side];
}

/** Walks for `ms`, a move every 250 ms (as a phone does while the stick is held), then stops. */
async function walk(ws, inbox, ms) {
  let seq = 1000;
  const sent = [];
  for (let t = 0; t < ms; t += 250) {
    const d = squareDir(t);
    sent.push(++seq);
    ws.send(JSON.stringify({ t: 'cmd', c: { type: 'move', x: d.x, z: d.z }, seq }));
    await wait(250);
  }
  ws.send(JSON.stringify({ t: 'cmd', c: { type: 'move', x: 0, z: 0 } }));
  await wait(500);
  const mine = new Set(sent);
  return {
    sent: sent.length,
    acked: inbox.filter((m) => m.t === 'ack' && mine.has(m.seq)).length,
    rejected: inbox.filter((m) => m.t === 'reject' && mine.has(m.seq)).length,
  };
}

export async function physSoak(base, soakS = SOAK_S, log = console.log) {
  const WS = globalThis.WebSocket ?? (await import('ws')).default;
  const ws = new WS(wsUrl(base));
  const inbox = [];
  ws.addEventListener('message', (e) => { try { inbox.push(JSON.parse(String(e.data))); } catch { /* binary / not ours */ } });
  await new Promise((ok, bad) => {
    ws.addEventListener('open', ok, { once: true });
    ws.addEventListener('error', () => bad(new Error('websocket did not open')), { once: true });
  });
  const until = async (pred, ms) => {
    for (let t = 0; t < ms; t += 100) {
      const hit = inbox.find(pred);
      if (hit) return hit;
      await wait(100);
    }
    return null;
  };
  const ping = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'ping' })), 5000);
  const reads = [];
  try {
    ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'phys-soak', profile: 'adult', resume: false }));
    const hi = await until((m) => m.t === 'welcome' || m.t === 'error', 10_000);
    if (hi?.t !== 'welcome') throw new Error(`no welcome${hi ? `: ${hi.k}` : ''}`);
    ws.send(JSON.stringify({ t: 'createRoom', name: 'phys-soak', mode: 'family', temp: true }));
    const got = await until((m) => m.t === 'snap' || m.t === 'error', 30_000); // in the room once its first snapshot comes
    if (got?.t !== 'snap') throw new Error(`createRoom: ${got ? got.k : 'no room within 30 s'}`);
    const walked = await walk(ws, inbox, soakS * 1000);
    log(`phys soak walk: ${walked.sent} moves, ${walked.acked} acked, ${walked.rejected} rejected`);
    if (walked.rejected > 0 || walked.acked === 0) throw new Error(`moves not accepted (${walked.acked} acked, ${walked.rejected} rejected)`);
    for (let i = 0; i < 2; i++) {
      if (i) await wait(5000);
      const h = await (await fetch(new URL('/health', base), { headers: { 'cache-control': 'no-store' } })).json();
      log(`phys soak read ${i + 1}: physWorlds ${h.physWorlds}, physSlowSteps ${h.physSlowSteps}, physStepUsMax ${h.physStepUsMax}, physErrorRooms ${h.physErrorRooms}, pumpGapMs ${h.pumpGapMs}`);
      reads.push(h);
    }
  } finally {
    clearInterval(ping);
    ws.close();
  }
  return { verdict: judgePhys(reads), reads };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [base, s] = process.argv.slice(2);
  if (!base) {
    console.log('::warning::phys soak: no server address, skipped');
    process.exit(0);
  }
  physSoak(base, Number(s) || SOAK_S)
    .then(({ verdict, reads }) => {
      const us = reads.map((h) => n(h.physStepUsMax)).join(', ');
      if (verdict === 'error') {
        console.log('::error::phys soak: Jolt failed in the test room (physErrorRooms > 0)');
        process.exit(1);
      }
      if (verdict === 'slow') {
        console.log(`::error::phys soak: the room's physics step is slow on both reads (physStepUsMax ${us} µs > 2000)`);
        process.exit(1);
      }
      if (verdict === 'nophys') {
        console.log('::error::phys soak: physWorlds 0 — the server has no physics (TF_PHYS=1 missing, or Jolt did not load)');
        process.exit(1);
      }
      console.log(`phys soak ok: physStepUsMax ${us} µs`);
    })
    .catch((e) => {
      console.log(`::error::phys soak could not run: ${e.message}`);
      process.exit(1);
    });
}
