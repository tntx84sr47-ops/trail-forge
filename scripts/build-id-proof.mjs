#!/usr/bin/env node
/* LIVEOPS BUILD-ID: proof on the REAL Cloudflare worker code (local workerd via `wrangler dev`, nothing deployed) that a new
   deploy makes the SAVE-SAFE-1 copy of a family world before the new build opens it.

     node scripts/build-id-proof.mjs        (npm run build-id:proof, ~60 s; exit 0 = PASS)

   1. build A (`--var TF_BUILD_SHA:<A>`): /health says saveBuild = A[:12]; a family room is created, the host leaves (saved).
   2. the worker is stopped and started again on the SAME store as build B (a deploy).
   3. the host comes back with the same token → the room is reopened by B → «worldCopies» lists one copy "A → B".
   4. control: B again on the same store (a restart, not a deploy) → still exactly one copy (no copy without a new build).
   Before BUILD-ID the worker could not read TF_BUILD_SHA (no `process` in workerd): saveBuild was `sv<N>` and step 3 found 0. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const PORT = Number(process.argv[process.argv.indexOf('--port') + 1] || 0) || 8797;
const base = `http://127.0.0.1:${PORT}`;
const persist = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-build-id-'));
const A = 'aaaa1111bbbb2222cccc3333dddd4444eeee5555';
const B = 'ffff6666aaaa7777bbbb8888cccc9999dddd0000';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let worker = null;
const stop = async () => {
  if (!worker) return;
  try {
    process.kill(-worker.pid, 'SIGTERM');
  } catch {
    /* gone */
  }
  worker = null;
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(`${base}/health`);
      await wait(250);
    } catch {
      return;
    }
  }
};
const fail = async (m) => {
  console.error(`FAIL: ${m}`);
  await stop();
  process.exit(1);
};

async function start(sha) {
  try {
    await fetch(`${base}/health`);
    await fail(`port ${PORT} already answers: stop it or pass --port`);
  } catch {
    /* free */
  }
  const vars = sha ? ['--var', `TF_BUILD_SHA:${sha}`] : [];
  worker = spawn('npx', ['wrangler', 'dev', '--config', 'server/cf/wrangler.toml', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', persist, '--var', `TF_COMMIT:${(sha ?? 'none').slice(0, 7)}`, ...vars], {
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  let log = '';
  worker.stdout.on('data', (d) => (log += d));
  worker.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`${base}/health`);
      if (r.ok) return await r.json();
    } catch {
      /* not up */
    }
    await wait(500);
  }
  await fail(`wrangler dev did not start:\n${log.slice(-1500)}`);
}

/** One socket: hello (+ createRoom when no token); resolves on the first snap. `ask` sends one message and waits for its reply type. */
function player(token) {
  const ws = new WebSocket(base.replace(/^http/, 'ws') + '/tf-ws');
  const me = { token, code: '', waiters: [] };
  const send = (m) => ws.send(JSON.stringify(m));
  me.ready = new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('no snap in 20 s')), 20_000);
    ws.on('open', () => send({ t: 'hello', v: 2, name: 'BuildId', profile: 'adult', char: 'hero', tier: 'lite', ...(token ? { token } : {}) }));
    ws.on('error', reject);
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      if (m.t === 'welcome') {
        me.token = m.token;
        if (!token) send({ t: 'createRoom', name: 'Build id proof', mode: 'family' });
      } else if (m.t === 'room') me.code = m.room.code;
      else if (m.t === 'snap') {
        clearTimeout(to);
        resolve();
      }
      for (const w of me.waiters.splice(0)) if (w.t === m.t || m.t === 'error') w.done(m);
        else me.waiters.push(w);
    });
  });
  me.ask = (msg, t) =>
    new Promise((done) => {
      me.waiters.push({ t, done });
      send(msg);
    });
  me.close = () =>
    new Promise((r) => {
      ws.once('close', r);
      ws.close();
    });
  return me;
}

async function copies(token) {
  const p = player(token);
  await p.ready;
  for (let i = 0; i < 40 && !p.code; i++) await wait(100);
  const r = await p.ask({ t: 'worldCopies' }, 'worldCopies');
  await p.close();
  await wait(1500);
  if (r.t !== 'worldCopies') await fail(`worldCopies answered ${JSON.stringify(r)}`);
  return { code: p.code, list: r.copies };
}

console.log('\n== 1. build A');
let h = await start(A);
console.log(`health saveBuild=${h.saveBuild} commit=${h.commit}`);
if (h.saveBuild !== A.slice(0, 12)) await fail(`the worker does not use TF_BUILD_SHA (saveBuild ${h.saveBuild})`);
const host = player(null);
await host.ready;
for (let i = 0; i < 40 && !host.code; i++) await wait(100);
if (!host.code) await fail('no room');
const token = host.token;
console.log(`room ${host.code} created by build A`);
await wait(1000);
await host.close();
await wait(2000);
await stop();

console.log('\n== 2. deploy: build B on the same store');
h = await start(B);
console.log(`health saveBuild=${h.saveBuild} commit=${h.commit}`);
if (h.saveBuild !== B.slice(0, 12)) await fail(`saveBuild ${h.saveBuild}`);

console.log('\n== 3. the host comes back: B opens the room');
const c1 = await copies(token);
console.log(`room ${c1.code} copies: ${JSON.stringify(c1.list)}`);
if (c1.list.length !== 1 || c1.list[0].from !== A.slice(0, 12) || c1.list[0].to !== B.slice(0, 12)) await fail('no "A → B" copy before the new build opened the world');
await stop();

console.log('\n== 4. control: B restarted (not a deploy) → no new copy');
await start(B);
const c2 = await copies(token);
console.log(`room ${c2.code} copies: ${JSON.stringify(c2.list)}`);
if (c2.list.length !== 1) await fail(`a restart of the same build made a copy (${c2.list.length})`);
await stop();
fs.rmSync(persist, { recursive: true, force: true });
console.log(`\nPASS build-id proof: the worker reads TF_BUILD_SHA, a new build copies the world first (${A.slice(0, 12)} → ${B.slice(0, 12)}), a restart does not`);
process.exit(0);
