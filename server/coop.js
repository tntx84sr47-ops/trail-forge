/* Wild Trail — Frontier server: one shared persistent world. No weapons, no damage:
   players gather, build, form clans and contest territory banners. */
import { WebSocketServer } from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import '../public/coop/shared.js';
const F = globalThis.COOPSHARED;

const CFG = {
  pvp: process.env.COOP_PVP !== '0',
  contestSeconds: +process.env.COOP_CONTEST_SECONDS || 90,
  shieldSeconds: process.env.COOP_SHIELD_SECONDS !== undefined ? +process.env.COOP_SHIELD_SECONDS : 600,
  respawn: +process.env.COOP_RESPAWN || 90,
  startRes: +process.env.COOP_START_RES || 0,
  file: process.env.COOP_SAVE || path.resolve(process.cwd(), 'server/data/coop.json'),
};
const now = () => Date.now();
const clampN = (v, a, b) => Math.max(a, Math.min(b, +v || 0));
const rid = n => crypto.randomBytes(n).toString('hex');

const MAPS_OK = ['dania', 'moontrail', 'forest', 'taiga', 'savanna', 'winter'];

/* One persistent world per map (Dania Beach and Moontrail have separate empires). */
function createWorld(mapId) {
  const CFGFILE = mapId === 'dania' ? CFG.file : CFG.file.replace(/\.json$/, '-' + mapId + '.json');
  const W = load();
  const nodes = F.genNodes(W.seed, mapId);
  const dead = new Map(); // node id -> {uses, respawnAt}
  for (const [k, v] of Object.entries(W.nodes || {})) dead.set(+k, v);
  const conns = new Set();
  const byId = new Map(); // player id -> player
  for (const p of Object.values(W.players)) byId.set(p.id, p);
  let dirty = false;

  function load() {
    try { const j = JSON.parse(fs.readFileSync(CFGFILE, 'utf8')); if (j && j.seed) { j.players = j.players || {}; j.banners = j.banners || []; j.structs = j.structs || []; j.clans = j.clans || {}; j.nextId = j.nextId || 1; return j; } } catch (e) {}
    return { seed: (Math.random() * 2 ** 31) | 0, players: {}, banners: [], structs: [], clans: {}, nextId: 1, nodes: {} };
  }
  function save() {
    if (!dirty) return; dirty = false;
    try {
      fs.mkdirSync(path.dirname(CFGFILE), { recursive: true });
      const nodesObj = {}; dead.forEach((v, k) => { nodesObj[k] = v; });
      fs.writeFileSync(CFGFILE + '.tmp', JSON.stringify({ ...W, nodes: nodesObj }));
      fs.renameSync(CFGFILE + '.tmp', CFGFILE);
    } catch (e) { console.warn('[coop] save failed', e.message); }
  }

  const send = (c, m) => { if (c.readyState === 1) c.send(JSON.stringify(m)); };
  const bcast = (m, except) => { const s = JSON.stringify(m); for (const c of conns) if (c !== except && c.readyState === 1 && c.pid) c.send(s); };
  const pub = p => ({ id: p.id, name: p.name, color: p.color, clan: p.clan || null });
  const clanPub = c => ({ id: c.id, name: c.name, color: c.color, n: c.members.length });
  const structs = () => [...W.banners, ...W.structs];
  const world = () => ({ banners: W.banners, structs: W.structs, map: mapId });
  const ofConn = c => (c.pid ? byId.get(c.pid) : null);
  const who = p => ({ owner: p.id, clan: p.clan || null });
  const online = () => [...conns].filter(c => c.pid && c.readyState === 1);
  const near = (c, x, z, r) => Math.hypot(c.x - x, c.z - z) <= r;
  const clanColor = c => F.CLAN_COLORS[c.color % F.CLAN_COLORS.length];

  function fullSync(c) {
    const p = byId.get(c.pid);
    send(c, { t: 'sync', banners: W.banners, structs: W.structs, clans: Object.values(W.clans).map(clanPub), me: me(p) });
  }
  function me(p) { return { id: p.id, name: p.name, color: p.color, inv: p.inv, tools: p.tools, clan: p.clan || null, clanName: p.clan && W.clans[p.clan] ? W.clans[p.clan].name : null, clanCode: p.clan && W.clans[p.clan] ? W.clans[p.clan].code : null }; }
  const toast = (c, k, extra) => send(c, { t: 'toast', k, ...extra });
  function setClanOnOwned(p) {
    for (const s of structs()) if (s.owner === p.id) s.clan = p.clan || null;
  }
  function syncAll() { for (const c of conns) if (c.pid) fullSync(c); dirty = true; }

  function accept(ws) {
    ws.pid = null; ws.x = 0; ws.z = 0; ws.yaw = 0; ws.lastGather = 0; ws.cnt = 0; ws.win = now();
    conns.add(ws);
    ws.on('message', raw => {
      const t0 = now(); if (t0 - ws.win > 1000) { ws.win = t0; ws.cnt = 0; } if (++ws.cnt > 60) return;
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      try { handle(ws, m); } catch (e) { console.warn('[coop] handler error', e.message); }
    });
    ws.on('close', () => { conns.delete(ws); if (ws.pid) bcast({ t: 'leave', id: ws.pid }); });
    ws.on('error', () => {});
  }

  function handle(c, m) {
    if (m.t === 'hello') {
      let p = m.token && W.players[m.token];
      if (!p) {
        const token = rid(12);
        p = { id: rid(4), token, name: '', color: 0, inv: { wood: CFG.startRes, stone: CFG.startRes, fiber: CFG.startRes }, tools: { axe: 0, pick: 0 }, clan: null, born: now() };
        W.players[token] = p; byId.set(p.id, p);
      }
      p.name = String(m.name || 'Catcher').replace(/[<>&]/g, '').slice(0, 14) || 'Catcher';
      p.color = clampN(m.color, 0, 7) | 0;
      if (p.clan && !W.clans[p.clan]) p.clan = null;
      c.pid = p.id; c.token = p.token;
      for (const o of conns) if (o !== c && o.pid === p.id) { try { o.close(); } catch (e) {} }
      const dd = []; dead.forEach((v, k) => { if (v.uses >= F.NODE_USES) dd.push(k); });
      send(c, { t: 'welcome', token: p.token, map: mapId, seed: W.seed, dead: dd, cfg: { pvp: CFG.pvp, contest: CFG.contestSeconds, shield: CFG.shieldSeconds, carry: F.CARRY }, banners: W.banners, structs: W.structs, clans: Object.values(W.clans).map(clanPub), me: me(p), serverTime: now() });
      bcast({ t: 'join', p: pub(p) }, c);
      dirty = true; return;
    }
    const p = ofConn(c); if (!p) return;
    switch (m.t) {
      case 'move': c.x = clampN(m.x, -900, 900); c.z = clampN(m.z, -900, 900); c.yaw = +m.yaw || 0; c.mv = m.mv ? 1 : 0; break;
      case 'gather': {
        const t0 = now(); if (t0 - c.lastGather < 450) return;
        const n = nodes[m.id | 0]; if (!n) return;
        const st = dead.get(n.id) || { uses: 0, respawnAt: 0 };
        if (st.uses >= F.NODE_USES) return toast(c, 'depleted');
        if (!near(c, n.x, n.z, 5.5)) return toast(c, 'far');
        const res = F.NODE_RES[n.type], y = F.yieldFor(p.tools, res);
        if ((p.inv[res] | 0) >= F.CARRY) return toast(c, 'full', { res });
        c.lastGather = t0;
        const got = Math.min(y, F.CARRY - (p.inv[res] | 0)); p.inv[res] = (p.inv[res] | 0) + got;
        st.uses++; st.last = t0; if (st.uses >= F.NODE_USES) { st.respawnAt = t0 + CFG.respawn * 1000; bcast({ t: 'node', id: n.id, dead: true }); }
        dead.set(n.id, st); dirty = true;
        send(c, { t: 'inv', inv: p.inv, got: { res, n: got }, node: { id: n.id, left: F.NODE_USES - st.uses } });
        break;
      }
      case 'place': {
        const type = String(m.type), P = F.PIECES[type]; if (!P) return;
        const sn = F.snap(type, +m.x, +m.z, m.rot | 0);
        if (Math.hypot(c.x - sn.x, c.z - sn.z) > 22) return toast(c, 'far');
        if (!F.afford(p.inv, P.cost)) return toast(c, 'poor');
        const err = F.checkPlace(world(), who(p), type, sn.x, sn.z, sn.rot);
        if (err) return toast(c, err);
        F.pay(p.inv, P.cost);
        let replaced = null;
        if (type === 'door') { const i = W.structs.findIndex(s => s.type === 'wall' && s.x === sn.x && s.z === sn.z && s.rot === sn.rot); if (i >= 0) { replaced = W.structs[i].id; W.structs.splice(i, 1); } }
        const s = { id: W.nextId++, type, x: sn.x, z: sn.z, rot: sn.rot, owner: p.id, clan: p.clan || null };
        if (type === 'banner') { s.level = 1; s.born = now(); s.prog = 0; W.banners.push(s); }
        else { if (type === 'chest') s.store = { wood: 0, stone: 0, fiber: 0 }; W.structs.push(s); }
        dirty = true;
        send(c, { t: 'inv', inv: p.inv });
        bcast({ t: 'add', s: type === 'chest' ? { ...s, store: undefined } : s, replaced });
        break;
      }
      case 'remove': {
        const id = m.id | 0, i = W.structs.findIndex(s => s.id === id); if (i < 0) return;
        const s = W.structs[i]; if (!F.friend(s, who(p)) || !near(c, s.x, s.z, 22)) return toast(c, 'far');
        const rf = F.refund(F.PIECES[s.type].cost); for (const k in rf) p.inv[k] = Math.min(F.CARRY, (p.inv[k] | 0) + rf[k]);
        if (s.store) for (const k in s.store) p.inv[k] = Math.min(F.CARRY, (p.inv[k] | 0) + (s.store[k] | 0));
        W.structs.splice(i, 1); dirty = true; send(c, { t: 'inv', inv: p.inv }); bcast({ t: 'del', id }); break;
      }
      case 'upgrade': {
        const b = W.banners.find(x => x.id === (m.id | 0)); if (!b || !F.friend(b, who(p))) return;
        if (!near(c, b.x, b.z, 14)) return toast(c, 'far');
        const nl = b.level + 1, U = F.UPGRADE[nl]; if (!U) return toast(c, 'maxlevel');
        if (U.bench && !F.hasNear(W.structs, b, 'bench')) return toast(c, 'needbench');
        if (U.chest && !F.hasNear(W.structs, b, 'chest')) return toast(c, 'needchest');
        if (F.countPieces(W.structs, b) < U.pieces) return toast(c, 'needpieces', { n: U.pieces });
        if (!F.afford(p.inv, U.cost)) return toast(c, 'poor');
        F.pay(p.inv, U.cost); b.level = nl; dirty = true; send(c, { t: 'inv', inv: p.inv }); bcast({ t: 'lvl', id: b.id, level: nl });
        break;
      }
      case 'craft': {
        const T = F.TOOLS[m.tool]; if (!T) return; const nl = (p.tools[m.tool] | 0) + 1; const L = T.lv[nl]; if (!L) return toast(c, 'maxlevel');
        let ok = false; for (const b of W.banners) if (F.friend(b, who(p)) && near(c, b.x, b.z, F.rad(b.level) + 4)) { for (const s of W.structs) if (s.type === 'bench' && F.friend(s, who(p)) && near(c, s.x, s.z, 12)) ok = true; }
        if (!ok) return toast(c, 'needbench');
        if (!F.afford(p.inv, L.cost)) return toast(c, 'poor');
        F.pay(p.inv, L.cost); p.tools[m.tool] = nl; dirty = true; send(c, { t: 'inv', inv: p.inv, tools: p.tools, crafted: m.tool });
        break;
      }
      case 'chest': {
        const s = W.structs.find(x => x.id === (m.id | 0) && x.type === 'chest'); if (!s || !F.friend(s, who(p)) || !near(c, s.x, s.z, 7)) return toast(c, 'far');
        if (m.op === 'dep' || m.op === 'wd') {
          const r = String(m.res); if (!F.RES.includes(r)) return; const n = clampN(m.n, 1, 150) | 0;
          if (m.op === 'dep') { const k = Math.min(n, p.inv[r] | 0); p.inv[r] -= k; s.store[r] = (s.store[r] | 0) + k; }
          else { const k = Math.min(n, s.store[r] | 0, F.CARRY - (p.inv[r] | 0)); s.store[r] -= k; p.inv[r] = (p.inv[r] | 0) + k; }
          dirty = true; send(c, { t: 'inv', inv: p.inv });
        }
        send(c, { t: 'store', id: s.id, store: s.store }); break;
      }
      case 'give': {
        const to = byId.get(String(m.to)), tc = to && online().find(o => o.pid === to.id); if (!tc || tc === c || !near(c, tc.x, tc.z, 9)) return toast(c, 'far');
        const r = String(m.res); if (!F.RES.includes(r)) return; const k = Math.min(clampN(m.n, 1, 150) | 0, p.inv[r] | 0, F.CARRY - (to.inv[r] | 0)); if (k <= 0) return;
        p.inv[r] -= k; to.inv[r] = (to.inv[r] | 0) + k; dirty = true;
        send(c, { t: 'inv', inv: p.inv }); send(tc, { t: 'inv', inv: to.inv }); send(tc, { t: 'toast', k: 'gift', from: p.name, res: r, n: k }); break;
      }
      case 'clan': {
        if (m.op === 'create') {
          if (p.clan) return toast(c, 'inclan'); const name = String(m.name || '').replace(/[<>&]/g, '').trim().slice(0, 14); if (name.length < 2) return toast(c, 'badname');
          let code; do { code = rid(3).toUpperCase().slice(0, 5); } while (Object.values(W.clans).some(x => x.code === code));
          const used = new Set(Object.values(W.clans).map(x => x.color)); let col = 0; while (used.has(col) && col < 7) col++;
          const cl = { id: rid(3), name, code, color: col, members: [p.id] }; W.clans[cl.id] = cl; p.clan = cl.id;
        } else if (m.op === 'join') {
          if (p.clan) return toast(c, 'inclan'); const cl = Object.values(W.clans).find(x => x.code === String(m.code || '').toUpperCase().trim()); if (!cl) return toast(c, 'noclan');
          if (cl.members.length >= 12) return toast(c, 'clanfull'); cl.members.push(p.id); p.clan = cl.id;
        } else if (m.op === 'leave') {
          if (!p.clan) return; const cl = W.clans[p.clan]; if (cl) { cl.members = cl.members.filter(x => x !== p.id); if (!cl.members.length) delete W.clans[cl.id]; } p.clan = null;
        } else return;
        setClanOnOwned(p); syncAll(); break;
      }
      case 'chat': { const k = m.k | 0; if (k < 0 || k >= F.CHAT.length) return; bcast({ t: 'chat', id: p.id, k }); break; }
      case 'lb': send(c, { t: 'lb', rows: leaderboard() }); break;
      case 'ping': send(c, { t: 'pong' }); break;
    }
  }

  function leaderboard() {
    const rows = []; const seen = new Set();
    for (const cl of Object.values(W.clans)) { rows.push({ name: cl.name, clan: true, color: cl.color, score: F.empireScore(structs(), null, cl.id), n: cl.members.length }); }
    for (const p of Object.values(W.players)) { if (p.clan) continue; const sc = F.empireScore(structs(), p.id, null); if (sc > 0 && !seen.has(p.id)) rows.push({ name: p.name, clan: false, color: p.color, score: sc, n: 1 }); }
    rows.sort((a, b) => b.score - a.score); return rows.slice(0, 10);
  }

  /* 8 Hz position broadcast + 1 Hz world tick */
  const posTimer = setInterval(() => {
    const list = online().map(c => { const p = byId.get(c.pid); return { i: p.id, x: +c.x.toFixed(2), z: +c.z.toFixed(2), r: +c.yaw.toFixed(2), m: c.mv | 0 }; });
    if (list.length) bcast({ t: 'pos', list });
  }, 125);
  const tickTimer = setInterval(() => {
    const t0 = now();
    dead.forEach((st, id) => { if (st.uses >= F.NODE_USES && t0 >= st.respawnAt) { dead.delete(id); bcast({ t: 'node', id, dead: false }); dirty = true; } else if (st.uses < F.NODE_USES && st.uses > 0 && t0 - (st.last || t0) > 120000) { dead.delete(id); dirty = true; } });
    if (CFG.pvp) contestTick(t0);
    save();
  }, 1000);

  const attackers = new Map(); // banner id -> {id: seconds}
  function contestTick(t0) {
    const on = online();
    for (const b of W.banners) {
      const ownerOnline = on.some(c => F.friend({ owner: c.pid, clan: byId.get(c.pid).clan || null }, b));
      const here = on.filter(c => near(c, b.x, b.z, 9) && !F.friend({ owner: c.pid, clan: byId.get(c.pid).clan || null }, b));
      const defendersNear = on.filter(c => near(c, b.x, b.z, 16) && F.friend({ owner: c.pid, clan: byId.get(c.pid).clan || null }, b)).length;
      const shielded = b.level === 1 && t0 - (b.born || 0) < CFG.shieldSeconds * 1000;
      const step = 100 / CFG.contestSeconds, old = b.prog || 0;
      if (here.length && ownerOnline && !shielded) {
        b.prog = Math.min(100, old + step * Math.min(3, here.length) * (defendersNear ? 0.35 : 1));
        const a = attackers.get(b.id) || {}; for (const c of here) a[c.pid] = (a[c.pid] || 0) + 1; attackers.set(b.id, a);
      } else b.prog = Math.max(0, old - step * 2.5);
      if (Math.round(b.prog) !== Math.round(old)) bcast({ t: 'contest', id: b.id, p: Math.round(b.prog), shield: shielded ? 1 : 0 });
      if (b.prog >= 100) {
        const a = attackers.get(b.id) || {}; const topId = Object.keys(a).sort((x, y) => a[y] - a[x])[0]; const np = byId.get(topId);
        attackers.delete(b.id); b.prog = 0; if (!np) continue;
        const oldOwner = b.owner, R = F.rad(b.level);
        for (const s of structs()) if (Math.hypot(s.x - b.x, s.z - b.z) <= R && (s.owner === oldOwner || (b.clan && s.clan === b.clan))) { s.owner = np.id; s.clan = np.clan || null; if (s.store) { /* contents stay */ } }
        b.level = Math.max(1, b.level - 1); b.born = t0;
        bcast({ t: 'flip', id: b.id, by: np.name, byClan: np.clan ? (W.clans[np.clan] || {}).name : null });
        syncAll();
      }
    }
  }

  const stop = () => { clearInterval(posTimer); clearInterval(tickTimer); dirty = true; save(); for (const c of conns) { try { c.close(); } catch (e) {} } };
  console.log(`[coop] world "${mapId}" seed ${W.seed} · ${nodes.length} resource nodes · PvP contest ${CFG.pvp ? 'on' : 'off'} · shield ${CFG.shieldSeconds}s`);
  return { accept, stop, state: W, cfg: CFG };
}

export function attachCoop(httpServer, opts = {}) {
  const route = opts.path || '/coop-ws';
  const worlds = new Map();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const getWorld = id => { if (!worlds.has(id)) worlds.set(id, createWorld(id)); return worlds.get(id); };
  httpServer.on('upgrade', (req, socket, head) => {
    if (!String(req.url || '').startsWith(route)) return;
    let map = 'dania';
    try { map = new URL(req.url, 'http://x').searchParams.get('map') || 'dania'; } catch (e) {}
    if (!MAPS_OK.includes(map)) map = 'dania';
    wss.handleUpgrade(req, socket, head, ws => getWorld(map).accept(ws));
  });
  const stop = () => { worlds.forEach(w => w.stop()); wss.close(); };
  httpServer.on('close', stop);
  getWorld('dania');
  return { stop, worlds, cfg: CFG, wss };
}
