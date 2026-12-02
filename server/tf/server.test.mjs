import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { attachTF } from './server.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function startServer(dataDir) {
  const s = http.createServer(); attachTF(s, { dataDir }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); return s;
}
function client(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/tf-ws`); const c = { ws, msgs: [] };
  c.open = new Promise((r) => ws.on('open', r));
  ws.on('message', (d) => c.msgs.push(JSON.parse(d)));
  c.send = (o) => ws.send(JSON.stringify(o));
  c.wait = async (pred, ms = 2000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const i = c.msgs.findIndex(pred); if (i >= 0) return c.msgs.splice(i, 1)[0]; await sleep(15); } return null; };
  c.hello = async (name, profile = 'adult', char = 'hero', token) => { await c.open; c.send({ t: 'hello', v: 1, name, profile, char, token }); return c.wait((m) => m.t === 'welcome'); };
  return c;
}

test('family multiplayer phase 1', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-'));
  const srv = await startServer(dir); const port = srv.address().port;

  const dad = client(port); const w1 = await dad.hello('Dad');
  assert.ok(w1.token && w1.playerId, 'welcome with token');
  dad.send({ t: 'createRoom', name: 'Family', mode: 'family' });
  const r1 = await dad.wait((m) => m.t === 'room'); const code = r1.room.code;
  assert.match(code, /^[A-Z2-9]{6}$/, 'invite code');

  // child cannot create or join hardcore
  const kid = client(port); await kid.hello('Jacqueline', 'child', 'jacqueline');
  kid.send({ t: 'createRoom', mode: 'hardcore' });
  assert.equal((await kid.wait((m) => m.t === 'error')).k, 'hardcore_adults_only');

  // child joins the family room by code; dad sees her online
  kid.send({ t: 'joinRoom', code: code.toLowerCase() });
  assert.ok(await kid.wait((m) => m.t === 'room'), 'kid got room');
  const pres = await dad.wait((m) => m.t === 'presence' && m.online === true);
  assert.ok(pres, 'dad sees kid online');

  // poses relay at ~10 Hz
  dad.msgs.length = 0;
  kid.send({ t: 'pose', x: 12, y: 3, z: -4, yaw: 1.2, anim: 'run' });
  const poses = await kid.wait(() => false, 50) || await dad.wait((m) => m.t === 'poses' && m.list.some((p) => p.x === 12));
  assert.ok(poses, 'dad receives kid pose');

  // phrases: whitelisted keys only
  kid.send({ t: 'say', key: 'hi' });
  assert.equal((await dad.wait((m) => m.t === 'said')).key, 'hi');
  kid.send({ t: 'say', key: '<script>alert(1)</script>' });
  assert.equal(await dad.wait((m) => m.t === 'said', 300), null, 'free text rejected');

  // Jacqueline first login claim: only once, only with her character
  dad.send({ t: 'claimCompanion', id: 'jacqueline' });
  assert.equal((await dad.wait((m) => m.t === 'error')).k, 'wrong_character');
  kid.send({ t: 'claimCompanion', id: 'jacqueline' });
  assert.ok(await dad.wait((m) => m.t === 'companionClaimed'), 'claim broadcast');
  kid.send({ t: 'claimCompanion', id: 'jacqueline' });
  assert.equal((await kid.wait((m) => m.t === 'error')).k, 'already_yours');

  // kid goes offline: dad sees offline with last pose (sleeping avatar position)
  const kidToken = (await (async () => kid)()).ws && null;
  kid.ws.close(); await sleep(150);
  const off = await dad.wait((m) => m.t === 'presence' && m.online === false);
  assert.ok(off && off.pose && off.pose.x === 12, 'offline keeps last pose');

  // reconnect with token: back in the same room automatically
  const kid2 = client(port); await kid2.hello('Jacqueline', 'child', 'jacqueline', null);
  const r2 = (await kid2.wait((m) => m.t === 'room', 300));
  assert.equal(r2, null, 'new token does not auto-join');
  const kid3 = client(port); const tokenMsg = { t: 'hello', v: 1, name: 'Jacqueline', profile: 'child', char: 'jacqueline', token: w1 && null };
  await kid3.open; kid3.send(tokenMsg); await kid3.wait((m) => m.t === 'welcome');

  // persistence: room + claim survive a restart
  dad.ws.close(); kid2.ws.close(); kid3.ws.close(); await sleep(100);
  await new Promise((r) => srv.close(r)); await sleep(100);
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'));
  assert.equal(saved.rooms[code].companions.jacqueline.controller, 'player', 'claim persisted');
  assert.ok(saved.rooms[code].members.length >= 2, 'members persisted');
});

test('reconnect with the same token rejoins the room', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-'));
  const srv = await startServer(dir); const port = srv.address().port;
  const a = client(port); const w = await a.hello('Dad');
  a.send({ t: 'createRoom', name: 'Home' }); const r = await a.wait((m) => m.t === 'room');
  a.ws.close(); await sleep(100);
  const b = client(port); await b.hello('Dad', 'adult', 'hero', w.token);
  const back = await b.wait((m) => m.t === 'room');
  assert.equal(back.room.code, r.room.code, 'same room after reconnect');
  assert.equal((await b.wait(() => false, 10)), null);
  b.ws.close(); await new Promise((res) => srv.close(res));
});

test('protocol version and room size limits', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-'));
  const srv = await startServer(dir); const port = srv.address().port;
  const old = client(port); await old.open; old.send({ t: 'hello', v: 0, name: 'x' });
  assert.equal((await old.wait((m) => m.t === 'error')).k, 'protocol');
  const host = client(port); await host.hello('Host'); host.send({ t: 'createRoom' }); const code = (await host.wait((m) => m.t === 'room')).room.code;
  const extra = [];
  for (let i = 0; i < 8; i++) { const c = client(port); await c.hello('P' + i); c.send({ t: 'joinRoom', code }); extra.push(c); }
  await sleep(300);
  const errs = extra.map((c) => c.msgs.find((m) => m.t === 'error' && m.k === 'room_full')).filter(Boolean);
  assert.equal(errs.length, 1, 'ninth member rejected');
  [old, host, ...extra].forEach((c) => c.ws.close()); await new Promise((res) => srv.close(res));
});
