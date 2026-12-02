/* Run the authoritative multiplayer server on Node: npm run server:tf2  (PORT, TF_DATA env). Owner: Claude. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { Hub, PROTOCOL, MAX_MEMBERS, EMPTY_ROOM_TTL_MS, type Store } from './hub.ts';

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

const hub = new Hub(store);
await hub.init();
const server = http.createServer((req, res) => {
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
