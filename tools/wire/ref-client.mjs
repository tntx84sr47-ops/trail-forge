#!/usr/bin/env node
/*
 * C-A3 — reference client for the Trail Frontier room protocol (docs/WIRE.md, protocol v2).
 * Plain Node + `ws`, no game code imported: proves a second client in any engine can join a room.
 *
 *   node tools/wire/ref-client.mjs [--url ws://127.0.0.1:3861/tf-ws] [--code ABC234] [--name Bot] [--seconds 3]
 *
 * Without --code it creates a temporary Family room and prints its code; with --code it joins that room.
 */
import WebSocket from 'ws';

/** Apply one `frame` (WireDiff) to a state: deletes first, then sets; '' replaces the whole state. */
export function applyFrame(state, f) {
  const walk = (root, p) => {
    const k = p.split('/');
    let n = root;
    for (let i = 0; i < k.length - 1; i++) n = n[k[i]];
    return [n, k[k.length - 1]];
  };
  for (const p of f.del ?? []) {
    const [n, k] = walk(state, p);
    if (n && typeof n === 'object') delete n[k];
  }
  for (const [p, v] of f.set ?? []) {
    if (p === '') {
      state = structuredClone(v);
      continue;
    }
    const [n, k] = walk(state, p);
    n[k] = structuredClone(v);
  }
  return state;
}

/**
 * Run one client. Resolves with a summary once the snapshot arrived, `framesWanted` frames were applied and the
 * jump command was acknowledged (or rejects on a server error / timeout).
 */
export function runRefClient(opts = {}) {
  const url = opts.url ?? 'ws://127.0.0.1:3861/tf-ws';
  const framesWanted = opts.frames ?? 2;
  const timeoutMs = opts.timeoutMs ?? 15000;
  const log = opts.log ?? (() => {});
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const out = { playerId: '', code: '', tick: 0, frames: 0, poses: 0, events: 0, acked: false, members: 0, keys: [], players: 0, state: null };
    let done = false;
    const finish = (err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { ws.close(); } catch { /* closed */ }
      if (err) reject(err);
      else resolve(out);
    };
    const timer = setTimeout(() => finish(new Error(`ref-client timeout: ${JSON.stringify({ ...out, state: undefined })}`)), timeoutMs);
    const send = (m) => ws.send(JSON.stringify(m));
    const check = () => {
      if (out.state && out.frames >= framesWanted && out.acked) finish();
    };
    ws.on('open', () => send({ t: 'hello', v: 2, name: opts.name ?? 'RefBot', profile: opts.profile ?? 'adult', char: opts.char ?? 'hero', tier: opts.tier ?? 'lite' }));
    ws.on('error', (e) => finish(e));
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      switch (m.t) {
        case 'welcome':
          out.playerId = m.playerId;
          log(`welcome: player ${m.playerId}, protocol ${m.protocol}`);
          if (opts.code) send({ t: 'joinRoom', code: opts.code });
          else send({ t: 'createRoom', name: opts.room ?? 'Ref room', mode: 'family', temp: true });
          break;
        case 'room':
          out.code = m.room.code;
          out.members = m.room.members.length;
          log(`room ${m.room.code} (${m.room.mode}), members: ${m.room.members.map((x) => x.name).join(', ')}`);
          break;
        case 'snap':
          out.state = m.state;
          out.tick = m.tick;
          out.keys = Object.keys(m.state ?? {}).sort();
          out.players = Object.keys(m.state?.players ?? {}).length;
          log(`snap: tick ${m.tick}, ${JSON.stringify(m.state).length} bytes, ${out.keys.length} sections, ${out.players} players`);
          send({ t: 'cmd', seq: 1, c: { type: 'jump' } });
          break;
        case 'frame':
          if (!out.state) break;
          out.state = applyFrame(out.state, m);
          out.frames++;
          out.tick = m.to;
          if (out.frames <= 3) log(`frame ${out.frames}: tick ${m.to}, ${m.set.length} set, ${m.del.length} del`);
          check();
          break;
        case 'poses':
          out.poses++;
          break;
        case 'ev':
          out.events += m.list.length;
          break;
        case 'ack':
          if (m.seq === 1) {
            out.acked = true;
            log('ack: jump');
            check();
          }
          break;
        case 'reject':
          finish(new Error(`command rejected: ${m.reason}`));
          break;
        case 'error':
          finish(new Error(`server error: ${m.k}`));
          break;
        default:
          break;
      }
    });
  });
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const arg = (k) => {
    const i = process.argv.indexOf(`--${k}`);
    return i > 0 ? process.argv[i + 1] : undefined;
  };
  runRefClient({ url: arg('url'), code: arg('code'), name: arg('name'), frames: Number(arg('frames') ?? 4), log: (s) => console.log(s) })
    .then((r) => {
      console.log(`OK: room ${r.code}, ${r.frames} frames applied, ${r.poses} pose batches, ${r.events} events, jump acked`);
      if (!arg('code')) console.log(`join from another client: node tools/wire/ref-client.mjs --code ${r.code}`);
    })
    .catch((e) => {
      console.error(String(e?.message ?? e));
      process.exit(1);
    });
}
