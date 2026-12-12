/* Run the authoritative multiplayer server on Node: npm run server:tf2  (PORT, TF_DATA env). Owner: Claude. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { addItem, type ItemId } from '../../shared/index.ts';
import { activate, emitSignal, ensureQuests } from '../../shared/quests.ts';
import { checkInvariants, ledger } from '../../shared/invariants.ts'; // ==== ITEMS ==== I2
import { Hub, PROTOCOL, MAX_MEMBERS, EMPTY_ROOM_TTL_MS, type Store } from './hub.ts';
import { testGive } from './test-give.ts';
import { testBoss } from './test-combat.ts'; // ==== COMBAT ==== CQ4 two-phone e2e
import { preloadRoomPhys } from '../../shared/physics/room-phys.ts'; // ==== COMBAT ==== C-A4
import { invariantsRoute, vitalsRoute } from './room-invariants.ts'; // ==== LIVEOPS ==== S-b7e4cd5, S-0d4f95d
import { nodeQaInbox } from './qa-inbox-node.ts'; // ==== LIVEOPS ==== QA-INBOX-1
import { adminRestoreRoute } from './admin-restore-route.ts'; // ==== LIVEOPS ==== ADMIN-NODE

const dir = process.env.TF_DATA || path.resolve(process.cwd(), 'server/data/tf2');
fs.mkdirSync(dir, { recursive: true });
const file = (k: string) => path.join(dir, k.replace(/[^a-zA-Z0-9_-]/g, '_') + '.json');
const store: Store = {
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

// ==== COMBAT ==== C-A4 stage 2: TF_PHYS=1 puts every room on Jolt (players: WORLD W-A3d, mobs/bosses: C-A4); Jolt is
// preloaded so each room is physical from tick 0 (bit-identical replays). Off by default.
const physOn = process.env.TF_PHYS === '1';
if (physOn) await preloadRoomPhys();
const hub = new Hub(store, physOn ? { room: { phys: true, mobPhys: true } } : {});
if (process.env.TF_PROBE === '1') hub.setProbe(4); // ==== LIVEOPS ==== S-2388d1c K2 desync probe, dev / e2e only
await hub.init();
/** Test hooks (TF_TEST=1 only): /tf-test/place?room&id&x&z, /tf-test/give?room&id&item&qty[&uid&g&dur&by], /tf-test/coins?room&id&n, /tf-test/stock?room&village&key&n, /tf-test/story?room, /tf-test/humanjac?room, /tf-test/quest?room&done=a,b&signal=k&n=1 (T-22: mark quests done / emit one signal), /tf-test/crate?room&id&x&z&access (T-23: drop a crate owned by `id`), /tf-test/builds?room (T-23: placed builds with contents and the change log), /tf-test/res?room&rid&kind&x&z&hp (QA: push a resource node, e.g. a carcass), /tf-test/invariants?room (I2: item/coin invariants + ledger). Never on in production. */
function testHook(req: http.IncomingMessage, res: http.ServerResponse): boolean {
  const u = new URL(req.url ?? '/', 'http://x');
  if (!u.pathname.startsWith('/tf-test/')) return false;
  const q = u.searchParams;
  const sim = hub.peekSim(q.get('room') ?? '');
  res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  if (!sim) {
    res.end('{"ok":false}');
    return true;
  }
  const st = sim.game.state;
  const id = q.get('id') ?? '';
  if (u.pathname === '/tf-test/boss') return res.end(JSON.stringify(testBoss(st, q))), true; // ==== COMBAT ==== CQ4: ?boss&bar
  if (u.pathname === '/tf-test/place' && st.players[id]) {
    const x = +(q.get('x') ?? 0);
    const z = +(q.get('z') ?? 0);
    const body = id === st.activeId ? st.player : st.slices[id]!.player;
    body.position.x = x;
    body.position.z = z;
    body.position.y = sim.game.heightAt(x, z) + 1;
    if (q.has('yaw')) body.yaw = +q.get('yaw')!;
    res.end('{"ok":true}');
    return true;
  }
  if (u.pathname === '/tf-test/res') {
    const x = +(q.get('x') ?? 0);
    const z = +(q.get('z') ?? 0);
    const hp = +(q.get('hp') ?? 5);
    st.resources.push({ id: q.get('rid') ?? 'qa_res', kind: (q.get('kind') ?? 'carcass') as never, x, z, y: sim.game.heightAt(x, z), hp, maxHp: hp, respawn: 0 });
    res.end('{"ok":true}');
    return true;
  }
  if (u.pathname === '/tf-test/humanjac') {
    st.companions.jacqueline.controller = 'player';
    res.end('{"ok":true}');
    return true;
  }
  if (u.pathname === '/tf-test/give' && st.players[id]) {
    res.end(JSON.stringify(testGive(st, id, q))); // G50: with uid (+g, dur, by) a unique graded row; world-wide dup refused
    return true;
  }
  if (u.pathname === '/tf-test/stock') {
    const v = st.villages.find((x) => x.id === q.get('village'));
    const key = q.get('key') as keyof NonNullable<typeof v>['stock'];
    if (!v || !(key in v.stock)) {
      res.end('{"ok":false}');
      return true;
    }
    v.stock[key] = +(q.get('n') ?? 0);
    res.end('{"ok":true}');
    return true;
  }
  if (u.pathname === '/tf-test/coins' && st.players[id]) {
    const n = +(q.get('n') ?? 0);
    if (id === st.activeId) st.coins = n;
    else st.slices[id]!.coins = n;
    res.end('{"ok":true}');
    return true;
  }
  if (u.pathname === '/tf-test/story') {
    const story = JSON.parse(JSON.stringify({ ...st.story, sites: undefined }));
    const online = Object.values(st.players).filter((m) => m.online).map((m) => m.id);
    res.end(JSON.stringify({ ok: true, story, journal: st.journal, online, sites: st.story.sites, hash: sim.stateHash() }));
    return true;
  }
  if (u.pathname === '/tf-test/quest') {
    const qs = ensureQuests(st);
    const env = { events: [] };
    for (const d of (q.get('done') ?? '').split(',').filter(Boolean)) {
      qs.done[d] = st.simTime;
      delete qs.active[d];
    }
    activate(st, env);
    if (q.get('signal')) emitSignal(st, q.get('signal')!, env, +(q.get('n') ?? 1));
    res.end(JSON.stringify({ ok: true, active: qs.active, scenes: qs.scenes, done: Object.keys(qs.done) }));
    return true;
  }
  if (u.pathname === '/tf-test/crate' && st.players[id]) {
    const x = +(q.get('x') ?? 0);
    const z = +(q.get('z') ?? 0);
    st.builds.push({ uid: `tt_${st.builds.length}_${Math.round(x)}`, id: 'crate', mat: 'wood', x, y: sim.game.heightAt(x, z), z, rot: 0, hp: 100, owner: id, access: (q.get('access') ?? 'family') as 'family' });
    res.end('{"ok":true}');
    return true;
  }
  if (u.pathname === '/tf-test/invariants') { // ==== ITEMS ==== I2: economy invariants + ledger of the live room
    res.end(JSON.stringify({ ok: true, issues: checkInvariants(st), ledger: ledger(st) }));
    return true;
  } // ==== ITEMS end ====
  if (u.pathname === '/tf-test/builds') {
    res.end(JSON.stringify({ ok: true, builds: st.builds.filter((b) => b.id === 'crate'), log: (st as unknown as { changeLog?: unknown }).changeLog ?? null }));
    return true;
  }
  res.end('{"ok":false}');
  return true;
}

const qa = nodeQaInbox(dir); // ==== LIVEOPS ==== QA-INBOX-1: /qa/* report inbox (files in <TF_DATA>/qa)
const server = http.createServer((req, res) => {
  if (qa.route(req, res)) return; // ==== LIVEOPS ==== QA-INBOX-1
  const inv = invariantsRoute(req.url ?? '/', req.method ?? 'GET', req.headers.authorization, process.env.ADMIN_TOKEN, hub.watch) ?? vitalsRoute(req.url ?? '/', req.method ?? 'GET', req.headers.authorization, process.env.ADMIN_TOKEN, () => hub.adminVitals()); // ==== LIVEOPS ==== S-b7e4cd5, S-0d4f95d /admin/vitals
  if (inv) return void (res.writeHead(inv.status, { 'content-type': 'application/json', 'cache-control': 'no-store' }), res.end(inv.body)); // ==== LIVEOPS ====
  const adm = adminRestoreRoute(req.url ?? '/', req.method ?? 'GET', req.headers.authorization, process.env.ADMIN_TOKEN, hub); if (adm) return void adm.then((r) => (res.writeHead(r.status, { 'content-type': 'application/json', 'cache-control': 'no-store' }), res.end(r.body)), () => (res.writeHead(500), res.end('{"ok":false,"err":"server"}'))); // ==== LIVEOPS ==== ADMIN-NODE /admin/copies|restore
  if (process.env.TF_TEST === '1' && testHook(req, res)) return;
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    return void res.end(JSON.stringify({ ok: true, game: 'trail-frontier', protocol: PROTOCOL, commit: process.env.TF_COMMIT || 'dev', maxPlayers: MAX_MEMBERS, emptyRoomTtlHours: EMPTY_ROOM_TTL_MS / 3600000, ...hub.stats() }));
  }
  res.writeHead(200, { 'content-type': 'text/plain' });
  res.end(`Trail Frontier server v2 ok ${JSON.stringify(hub.stats())}\n`);
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 });
server.on('upgrade', (req, socket, head) => {
  if (!String(req.url ?? '').startsWith('/tf-ws')) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => {
    const h = hub.accept({ send: (d) => ws.readyState === 1 && ws.send(d), close: (c, r) => ws.close(c, r) });
    ws.on('message', (raw) => void h.message(raw.toString()));
    ws.on('close', h.close);
    ws.on('error', () => {});
  });
});
let busy = false;
setInterval(() => {
  if (busy) return;
  busy = true;
  hub.pump().catch((e) => console.warn('[tf2] pump', e.message)).finally(() => (busy = false));
}, 50);
const port = +(process.env.PORT || 3861);
server.listen(port, '0.0.0.0', () => console.log(`[tf2] authoritative multiplayer on :${port} /tf-ws`));
setInterval(() => void hub.gc().catch(() => {}), 3600_000);
const bye = () => hub.save().finally(() => process.exit(0));
process.on('SIGINT', bye);
process.on('SIGTERM', bye);
