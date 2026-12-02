#!/usr/bin/env node
/* D1 — traffic per player: two bots in one room walk around for N seconds; prints bytes/s received and sent per player.
   node scripts/measure-traffic.mjs [ws://127.0.0.1:8787/tf-ws] [seconds=60] [players=2] */
import WebSocket from 'ws';

const url = process.argv[2] ?? 'ws://127.0.0.1:8787/tf-ws';
const secs = Number(process.argv[3] ?? 60);
const n = Math.min(4, Number(process.argv[4] ?? 2));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function bot(name) {
  return new Promise((resolve, reject) => {
    const w = new WebSocket(url);
    const b = { name, w, rx: 0, tx: 0, byType: {}, msgs: 0, log: [], measuring: false };
    w.on('error', reject);
    w.on('message', (d) => {
      const raw = d.toString();
      const m = JSON.parse(raw);
      b.log.push(m);
      if (b.measuring) {
        b.rx += Buffer.byteLength(raw);
        b.msgs++;
        b.byType[m.t] = (b.byType[m.t] ?? 0) + Buffer.byteLength(raw);
      }
    });
    b.send = (o) => {
      const s = JSON.stringify(o);
      if (b.measuring) b.tx += Buffer.byteLength(s);
      w.send(s);
    };
    w.on('open', () => {
      b.send({ t: 'hello', v: 2, name, profile: 'adult', char: 'hero' });
      resolve(b);
    });
  });
}

const bots = [];
for (let i = 0; i < n; i++) bots.push(await bot('Bot' + i));
await sleep(500);
bots[0].send({ t: 'createRoom', mode: 'family', name: 'Load' });
await sleep(1500);
const code = bots[0].log.find((m) => m.t === 'room').room.code;
for (const b of bots.slice(1)) {
  b.send({ t: 'joinRoom', code });
  await sleep(1000);
}
await sleep(3000); // the initial snapshot is a one-off and is reported separately
const snapBytes = bots.map((b) => Buffer.byteLength(JSON.stringify(b.log.find((m) => m.t === 'snap') ?? {})));
for (const b of bots) b.measuring = true;
const t0 = Date.now();
let k = 0;
while (Date.now() - t0 < secs * 1000) {
  k++;
  for (const [i, b] of bots.entries()) {
    const a = k * 0.35 + i * 2;
    b.send({ t: 'cmd', c: { type: 'look', yaw: a, pitch: 0 } });
    b.send({ t: 'cmd', c: { type: 'move', x: 0, z: 1 } });
    if (k % 12 === 0) b.send({ t: 'cmd', c: { type: 'jump' } });
  }
  await sleep(250);
}
const el = (Date.now() - t0) / 1000;
const res = bots.map((b, i) => ({
  player: b.name,
  rxKBps: +(b.rx / el / 1024).toFixed(2),
  txKBps: +(b.tx / el / 1024).toFixed(2),
  msgsPerSec: +(b.msgs / el).toFixed(1),
  rxByType: Object.fromEntries(Object.entries(b.byType).map(([t, v]) => [t, +(v / el / 1024).toFixed(2)])),
  firstSnapshotKB: +(snapBytes[i] / 1024).toFixed(1),
}));
console.log(JSON.stringify({ url, seconds: +el.toFixed(1), players: n, results: res, target: '<= 20 KB/s per player' }, null, 2));
const worst = Math.max(...res.map((r) => r.rxKBps + r.txKBps));
console.log(`worst player total (rx+tx): ${worst.toFixed(2)} KB/s ${worst <= 20 ? 'OK' : 'OVER TARGET'}`);
for (const b of bots) b.w.close();
process.exit(worst <= 20 ? 0 : 1);
