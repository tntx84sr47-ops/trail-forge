#!/usr/bin/env node
/* LIVEOPS (RELEASE-CHECKLIST line 12): dry-run of the owner's «Restore a family world» button
   (.github/workflows/restore-world.yml) end to end on the REAL Cloudflare worker code, locally — nothing is deployed and the
   live server is not touched (a real run sets a new ADMIN_TOKEN secret, which restarts the live server).

     node scripts/restore-world-dry-run.mjs            (starts `wrangler dev` itself on :8795 with a fresh store)
     node scripts/restore-world-dry-run.mjs --node     (ADMIN-NODE: the self-hosted Node room server instead — builds
                                                        server/dist/tf2.mjs and runs it on :8795 with a fresh TF_DATA)
     node scripts/restore-world-dry-run.mjs --url http://127.0.0.1:8795 --token T   (an already running worker / Node server)

   What it proves, in order:
   1. A family room is created over the real socket (docs/WIRE.md); the hero stands still → the first autosave writes the
      hourly copy h0 and the daily copy at the SPAWN spot. Then the hero walks away (≥ 8 m) and the room saves the NEW spot.
   2. /admin/* without / with a wrong token → 403 bad_token.
   3. The workflow's OWN shell step (taken from restore-world.yml; only the server URL, the token and the `wrangler secret put`
      line are replaced) with action=list → exit 0, the copies h0 and day are listed.
   4. The same step with action=restore while the player is still in the room → refused (room_busy), exit ≠ 0.
   5. Player leaves; action=restore from=h0 → exit 0, `keptAs` names the simprev:<code>:<time> copy of the replaced world.
   6. The player comes back with the same token: the world is the copy — the hero stands at the spawn spot again, not where
      they walked to. Then from=day also restores (exit 0).
   Exit 0 = PASS. Any step that does not hold prints FAIL and exits 1. */
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const arg = (k) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const PORT = Number(arg('port') ?? 8795);
let base = arg('url') ?? `http://127.0.0.1:${PORT}`;
const NODE = process.argv.includes('--node');
const TOKEN = arg('token') ?? 'dryrun' + Math.random().toString(36).slice(2, 14);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const step = (s) => console.log(`\n== ${s}`);
let worker = null;
const stop = () => {
  if (!worker) return;
  try {
    process.kill(-worker.pid, 'SIGTERM');
  } catch {
    /* already gone */
  }
  worker = null;
};
const fail = (m) => {
  console.error(`FAIL: ${m}`);
  stop();
  process.exit(1);
};

async function startWorker() {
  try {
    await fetch(`${base}/health`);
    fail(`port ${PORT} already answers (an old worker?): stop it or pass --port`);
  } catch {
    /* free: good */
  }
  const persist = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-restore-dry-'));
  if (NODE) execFileSync('npm', ['run', '-s', 'build:server'], { stdio: 'inherit' });
  worker = NODE
    ? spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_DATA: persist, ADMIN_TOKEN: TOKEN, TF_COMMIT: 'dryrun' }, stdio: ['ignore', 'pipe', 'pipe'], detached: true })
    : spawn('npx', ['wrangler', 'dev', '--config', 'server/cf/wrangler.toml', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', persist, '--var', `ADMIN_TOKEN:${TOKEN}`, '--var', 'TF_COMMIT:dryrun'], {
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true, // own process group: stop() ends npx, wrangler AND workerd (a SIGTERM to npx alone left workerd serving)
  });
  let log = '';
  worker.stdout.on('data', (d) => (log += d));
  worker.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${base}/health`)).ok) return;
    } catch {
      /* not up yet */
    }
    await wait(500);
  }
  fail(`${NODE ? 'node server' : 'wrangler dev'} did not start:\n${log.slice(-2000)}`);
}

/** One player on the real socket. Keeps the state from snap + frames. */
function player(token) {
  const ws = new WebSocket(base.replace(/^http/, 'ws') + '/tf-ws');
  const me = { ws, token, id: '', code: '', state: null, seq: 0, ready: null };
  const send = (m) => ws.send(JSON.stringify(m));
  me.cmd = (c) => send({ t: 'cmd', seq: ++me.seq, c });
  me.ready = new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('no snap in 20 s')), 20_000);
    ws.on('open', () => send({ t: 'hello', v: 2, name: 'DryRun', profile: 'adult', char: 'hero', tier: 'lite', ...(token ? { token } : {}) }));
    ws.on('error', reject);
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      if (m.t === 'welcome') {
        me.token = m.token;
        me.id = m.playerId;
        if (!token) send({ t: 'createRoom', name: 'Restore dry-run', mode: 'family' });
      } else if (m.t === 'room') me.code = m.room.code;
      else if (m.t === 'snap') {
        me.state = m.state;
        clearTimeout(to);
        resolve();
      } else if (m.t === 'frame' && me.state) {
        for (const p of m.del ?? []) {
          const k = p.split('/');
          let n = me.state;
          for (let i = 0; i < k.length - 1; i++) n = n?.[k[i]];
          if (n && typeof n === 'object') delete n[k.at(-1)];
        }
        for (const [p, v] of m.set ?? []) {
          if (p === '') {
            me.state = structuredClone(v);
            continue;
          }
          const k = p.split('/');
          let n = me.state;
          for (let i = 0; i < k.length - 1; i++) n = n[k[i]];
          n[k.at(-1)] = structuredClone(v);
        }
      } else if (m.t === 'error') reject(new Error(`server error ${m.k}`));
    });
  });
  me.pos = () => {
    const s = me.state;
    const body = s?.activeId === me.id ? s.player : s?.slices?.[me.id]?.player;
    return body?.position ? { x: body.position.x, z: body.position.z } : null;
  };
  me.close = () =>
    new Promise((r) => {
      ws.once('close', r);
      ws.close();
    });
  return me;
}

/** The workflow's own `List or restore` shell, with only URL, token and the secret upload replaced. */
function workflowScript() {
  const yml = fs.readFileSync('.github/workflows/restore-world.yml', 'utf8');
  const at = yml.indexOf('run: |', yml.indexOf('- name: List or restore'));
  if (at < 0) fail('restore-world.yml has no «List or restore» run step: update this dry-run');
  const lines = yml.slice(at).split('\n').slice(1);
  const indent = lines[0].match(/^\s*/)[0].length;
  const body = [];
  for (const l of lines) {
    if (l.trim() && l.match(/^\s*/)[0].length < indent) break;
    body.push(l.slice(indent));
  }
  let sh = body.join('\n');
  const swaps = [
    [/^url=.*server-url\.txt.*$/m, `url='${base}'`],
    [/^token=\$\(openssl rand -hex 24\)$/m, `token='${TOKEN}'`],
    [/^printf .*wrangler@4 secret put ADMIN_TOKEN.*$/m, ': # dry-run: the token is a local --var, no secret upload, no live restart'],
  ];
  for (const [re, by] of swaps) {
    if (!re.test(sh)) fail(`restore-world.yml changed (no line matching ${re}): update this dry-run`);
    sh = sh.replace(re, by);
  }
  sh = sh.replace(/sleep 5/g, 'sleep 0');
  return sh;
}
function runWorkflow(code, action, from = 'h0') {
  const summary = path.join(os.tmpdir(), `tf-restore-summary-${process.pid}.md`);
  try {
    const out = execFileSync('bash', ['-c', workflowScript()], { env: { ...process.env, CODE: code, ACTION: action, FROM: from, GITHUB_STEP_SUMMARY: summary }, encoding: 'utf8' });
    return { exit: 0, out: out.trim() };
  } catch (e) {
    return { exit: e.status ?? 1, out: String(e.stdout ?? '').trim() };
  }
}

if (!arg('url')) {
  step(NODE ? `start the self-hosted Node room server :${PORT} (server/dist/tf2.mjs, fresh TF_DATA, ADMIN_TOKEN env)` : `start the real worker code: wrangler dev :${PORT} (local workerd, fresh store, ADMIN_TOKEN as a local var)`);
  await startWorker();
}
console.log(`server ${base}: ${(await (await fetch(`${base}/health`)).text()).slice(0, 120)}`);

step('1. a family room; the first autosave copies the world at the spawn spot; then the hero walks away');
const a = player(null);
await a.ready;
for (let i = 0; i < 40 && !a.code; i++) await wait(100);
if (!a.code) fail('no room code');
const spawn0 = a.pos();
console.log(`room ${a.code}, player ${a.id}, spawn at ${JSON.stringify(spawn0)}`);
await wait(13_000); // SAVE_EVERY_MS = 10 s: the first autosave writes h0 + day (both at the spawn spot)
for (let i = 0; i < 40; i++) {
  a.cmd({ type: 'move', x: 0, z: -1, sprint: true });
  await wait(150);
}
a.cmd({ type: 'move', x: 0, z: 0 });
await wait(500);
const walked = a.pos();
const away = Math.hypot(walked.x - spawn0.x, walked.z - spawn0.z);
console.log(`walked to ${JSON.stringify(walked)} (${away.toFixed(1)} m from the spawn)`);
if (away < 8) fail(`the hero did not walk away (${away.toFixed(1)} m)`);
await wait(11_000); // the next autosave stores the walked world (h0 is hourly: it keeps the spawn spot)

step('2. /admin without / with a wrong token');
for (const h of [{}, { authorization: 'Bearer nope' }]) {
  const r = await fetch(`${base}/admin/copies?code=${a.code}`, { headers: h });
  const b = await r.text();
  console.log(`${r.status} ${b}`);
  if (r.status !== 403 || !b.includes('bad_token')) fail('admin answered without the right token');
}

step('3. workflow step, action=list');
const list = runWorkflow(a.code, 'list');
console.log(list.out);
if (list.exit !== 0) fail(`list exit ${list.exit}`);
const ids = (JSON.parse(list.out.split('\n').at(-1)).copies ?? []).map((c) => c.id);
if (!ids.includes('h0') || !ids.includes('day')) fail(`copies h0 + day expected, got ${ids}`);

step('4. workflow step, action=restore while the player is in the room → refused');
const busy = runWorkflow(a.code, 'restore', 'h0');
console.log(busy.out);
if (busy.exit === 0 || !busy.out.includes('room_busy')) fail('restore went through while someone was in the room');

step('5. player leaves; action=restore from=h0');
const tok = a.token;
await a.close();
await wait(1500);
const ok = runWorkflow(a.code, 'restore', 'h0');
console.log(ok.out);
if (ok.exit !== 0) fail(`restore exit ${ok.exit}`);
const kept = JSON.parse(ok.out.split('\n').at(-1)).keptAs;
if (!/^simprev:/.test(kept ?? '')) fail(`the replaced world was not kept (keptAs ${kept})`);

step('6. the player comes back: the world is the copy (hero at the spawn spot, not where they walked)');
const b = player(tok);
await b.ready;
await wait(800);
const back = b.pos();
const dSpawn = Math.hypot(back.x - spawn0.x, back.z - spawn0.z);
const dWalk = Math.hypot(back.x - walked.x, back.z - walked.z);
console.log(`back at ${JSON.stringify(back)}: ${dSpawn.toFixed(1)} m from the spawn, ${dWalk.toFixed(1)} m from the walked spot`);
if (!(dSpawn < 2 && dWalk > 6)) fail('the restored world is not the copy');
await b.close();
await wait(1500);
const day = runWorkflow(a.code, 'restore', 'day');
console.log(day.out);
if (day.exit !== 0) fail(`restore from=day exit ${day.exit}`);

console.log(`\nPASS restore-world dry-run on ${NODE ? 'the Node server ' : ''}${base}: list, busy refusal, restore h0 + day, world back, replaced world kept as ${kept}`);
stop();
process.exit(0);
