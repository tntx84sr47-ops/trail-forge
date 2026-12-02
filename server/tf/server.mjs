/* Trail Frontier — family multiplayer server, phase 1 (rooms, presence, poses, phrases, companions).
   Transport: WebSocket JSON on /tf-ws. Owner: Claude. Protocol: docs/MULTIPLAYER.md */
import { WebSocketServer } from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const PROTOCOL = 1;
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_MEMBERS = 8;
const POSE_HZ = 10;
const clampN = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : 0));
const now = () => Date.now();
const rid = (n) => crypto.randomBytes(n).toString('hex');
const cleanName = (s) => String(s || '').replace(/[<>&"'`\\]/g, '').trim().slice(0, 16) || 'Player';

export function createTFServer(opts = {}) {
  const dataDir = opts.dataDir || process.env.TF_DATA || path.resolve(process.cwd(), 'server/data/tf');
  const phraseOk = opts.phraseOk || ((k) => /^[a-z0-9_.-]{1,40}$/.test(String(k)));
  const file = path.join(dataDir, 'world.json');
  const D = load();
  const conns = new Set();
  let dirty = false;

  function load() {
    try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); j.players ||= {}; j.rooms ||= {}; return j; } catch { return { players: {}, rooms: {} }; }
  }
  function save(force) {
    if (!dirty && !force) return; dirty = false;
    try { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(D)); fs.renameSync(file + '.tmp', file); } catch (e) { console.warn('[tf] save', e.message); }
  }
  const byToken = (tok) => Object.values(D.players).find((p) => p.token === tok);
  const send = (c, m) => { if (c.readyState === 1) c.send(JSON.stringify(m)); };
  const roomConns = (code) => [...conns].filter((c) => c.pid && c.room === code && c.readyState === 1);
  const bcast = (code, m, except) => { const s = JSON.stringify(m); for (const c of roomConns(code)) if (c !== except) c.send(s); };
  const online = (code, pid) => roomConns(code).some((c) => c.pid === pid);
  function roomView(r) {
    return { code: r.code, name: r.name, mode: r.mode, host: r.host, companions: r.companions,
      members: r.members.map((id) => { const p = D.players[id]; return { id, name: p.name, profile: p.profile, char: p.char, online: online(r.code, id), lastSeen: p.lastSeen, pose: p.pose || null }; }) };
  }
  const pushRoom = (code) => { const r = D.rooms[code]; if (r) bcast(code, { t: 'room', room: roomView(r) }); };
  function newCode() { let c; do { c = Array.from(crypto.randomBytes(6), (b) => CODE_ABC[b % CODE_ABC.length]).join(''); } while (D.rooms[c]); return c; }

  function accept(ws) {
    ws.pid = null; ws.room = null; ws.win = now(); ws.cnt = 0; ws.lastPose = 0;
    conns.add(ws);
    ws.on('message', (raw) => {
      const t = now(); if (t - ws.win > 1000) { ws.win = t; ws.cnt = 0; } if (++ws.cnt > 40) return;
      let m; try { m = JSON.parse(raw); } catch { return; }
      try { handle(ws, m); } catch (e) { console.warn('[tf] handler', e.message); }
    });
    ws.on('close', () => { conns.delete(ws); if (ws.pid) { const p = D.players[ws.pid]; if (p) { p.lastSeen = now(); dirty = true; } if (ws.room && !online(ws.room, ws.pid)) { bcast(ws.room, { t: 'presence', id: ws.pid, online: false, pose: p && p.pose }); } } });
    ws.on('error', () => {});
  }

  function enter(ws, code) {
    const r = D.rooms[code]; const p = D.players[ws.pid];
    if (!r) return send(ws, { t: 'error', k: 'no_room' });
    if (r.mode === 'hardcore' && p.profile !== 'adult') return send(ws, { t: 'error', k: 'hardcore_adults_only' });
    if (!r.members.includes(p.id)) { if (r.members.length >= MAX_MEMBERS) return send(ws, { t: 'error', k: 'room_full' }); r.members.push(p.id); }
    ws.room = code; p.room = code; dirty = true;
    send(ws, { t: 'room', room: roomView(r) });
    bcast(code, { t: 'presence', id: p.id, online: true, pose: p.pose || null }, ws);
    pushRoom(code);
  }

  function handle(ws, m) {
    if (m.t === 'hello') {
      if ((m.v | 0) !== PROTOCOL) return send(ws, { t: 'error', k: 'protocol', need: PROTOCOL });
      let p = m.token && byToken(String(m.token));
      if (!p) { p = { id: rid(4), token: rid(12), created: now() }; D.players[p.id] = p; }
      p.name = cleanName(m.name); p.profile = m.profile === 'child' ? 'child' : 'adult';
      p.char = ['hero', 'jacqueline', 'adam'].includes(m.char) ? m.char : 'hero';
      ws.pid = p.id; dirty = true;
      for (const o of conns) if (o !== ws && o.pid === p.id) try { o.close(4000, 'replaced'); } catch {}
      send(ws, { t: 'welcome', token: p.token, playerId: p.id, protocol: PROTOCOL });
      if (p.room && D.rooms[p.room]) enter(ws, p.room);
      return;
    }
    if (!ws.pid) return send(ws, { t: 'error', k: 'hello_first' });
    const p = D.players[ws.pid];
    switch (m.t) {
      case 'createRoom': {
        const mode = m.mode === 'hardcore' ? 'hardcore' : 'family';
        if (mode === 'hardcore' && p.profile !== 'adult') return send(ws, { t: 'error', k: 'hardcore_adults_only' });
        const code = newCode();
        D.rooms[code] = { code, name: cleanName(m.name || 'Family'), mode, host: p.id, members: [], created: now(), companions: { jacqueline: { controller: 'ai', playerId: null, firstLoginAt: null } } };
        dirty = true; enter(ws, code); break;
      }
      case 'joinRoom': enter(ws, String(m.code || '').toUpperCase().trim()); break;
      case 'leaveRoom': {
        const r = ws.room && D.rooms[ws.room]; if (!r) return;
        r.members = r.members.filter((x) => x !== p.id); p.room = null; const code = ws.room; ws.room = null; dirty = true;
        bcast(code, { t: 'presence', id: p.id, online: false, left: true }); pushRoom(code); break;
      }
      case 'pose': {
        if (!ws.room) return; const t = now(); if (t - ws.lastPose < 1000 / (POSE_HZ * 1.5)) return; ws.lastPose = t;
        p.pose = { x: clampN(m.x, -2000, 2000), y: clampN(m.y, -200, 500), z: clampN(m.z, -2000, 2000), yaw: clampN(m.yaw, -100, 100), anim: String(m.anim || 'idle').slice(0, 16), mounted: !!m.mounted };
        ws.posed = true; break;
      }
      case 'say': { if (!ws.room || !phraseOk(m.key)) return; bcast(ws.room, { t: 'said', id: p.id, key: String(m.key) }); break; }
      case 'claimCompanion': {
        const r = ws.room && D.rooms[ws.room]; if (!r || m.id !== 'jacqueline') return;
        const j = r.companions.jacqueline;
        if (j.controller === 'player') return send(ws, { t: 'error', k: j.playerId === p.id ? 'already_yours' : 'already_claimed' });
        if (p.char !== 'jacqueline') return send(ws, { t: 'error', k: 'wrong_character' });
        j.controller = 'player'; j.playerId = p.id; j.firstLoginAt = now(); dirty = true;
        bcast(ws.room, { t: 'companionClaimed', id: 'jacqueline', playerId: p.id }); pushRoom(ws.room); break;
      }
      case 'ping': send(ws, { t: 'pong', at: now() }); break;
    }
  }

  const poseTimer = setInterval(() => {
    const byRoom = new Map();
    for (const c of conns) { if (!c.pid || !c.room || !c.posed) continue; const p = D.players[c.pid]; if (!p.pose) continue; if (!byRoom.has(c.room)) byRoom.set(c.room, []); byRoom.get(c.room).push({ i: p.id, ...p.pose }); }
    for (const [code, list] of byRoom) bcast(code, { t: 'poses', list });
  }, 1000 / POSE_HZ);
  const saveTimer = setInterval(() => save(), 5000);
  const stop = () => { clearInterval(poseTimer); clearInterval(saveTimer); save(true); for (const c of conns) try { c.close(); } catch {} };
  return { accept, stop, data: D };
}

export function attachTF(httpServer, opts = {}) {
  const route = opts.path || '/tf-ws';
  const srv = createTFServer(opts);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 });
  httpServer.on('upgrade', (req, socket, head) => {
    if (!String(req.url || '').startsWith(route)) return;
    wss.handleUpgrade(req, socket, head, (ws) => srv.accept(ws));
  });
  httpServer.on('close', () => { srv.stop(); wss.close(); });
  return srv;
}
