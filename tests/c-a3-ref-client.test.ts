// C-A3: the reference client (tools/wire/ref-client.mjs, docs/WIRE.md) joins a real Hub over a real WebSocket.
import { describe, it, expect, afterAll } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
// @ts-expect-error -- the repo has no @types/ws (a new dependency is its own PR); typed locally below
import { WebSocketServer } from 'ws';
import { Hub, type Store } from '../server/world/hub.ts';
import { applyFrame, runRefClient } from '../tools/wire/ref-client.mjs';
import { applyWire } from '../server/world/wire.ts';
import type { Json } from '../shared/index.ts';

interface WsLike {
  readyState: number;
  send(d: string): void;
  close(c?: number, r?: string): void;
  on(ev: string, f: (...a: unknown[]) => void): void;
}

function memStore(): Store {
  const m = new Map<string, string>();
  return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v) };
}

const stops: (() => void)[] = [];
afterAll(() => stops.forEach((f) => f()));

async function serve(): Promise<string> {
  const hub = new Hub(memStore());
  await hub.init();
  const server = http.createServer((_q, r) => r.end('ok'));
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 });
  server.on('upgrade', (req, socket, head) => {
    if (!String(req.url ?? '').startsWith('/tf-ws')) return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws: WsLike) => {
      const h = hub.accept({ send: (d) => ws.readyState === 1 && ws.send(d), close: (c, r) => ws.close(c, r) });
      ws.on('message', (raw) => void h.message(String(raw)));
      ws.on('close', () => h.close());
      ws.on('error', () => {});
    });
  });
  let busy = false;
  const iv = setInterval(() => {
    if (busy) return;
    busy = true;
    hub.pump().finally(() => (busy = false));
  }, 50);
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  stops.push(() => {
    clearInterval(iv);
    wss.close();
    server.close();
  });
  return `ws://127.0.0.1:${(server.address() as AddressInfo).port}/tf-ws`;
}

describe('C-A3 reference client', () => {
  it('applyFrame matches the server applyWire', () => {
    const base = { a: { b: [1, 2, 3], c: 'x' }, d: 4 } as Json;
    const f = { from: 1, to: 1, set: [['a/b/1', 9], ['e', { f: 1 }]] as [string, Json][], del: ['a/c'] };
    expect(applyFrame(structuredClone(base), f)).toEqual(applyWire(base, f));
    expect(applyFrame(structuredClone(base), { set: [['', { z: 1 }]], del: [] })).toEqual({ z: 1 });
  });

  it('two plain clients join one room: snapshot, frames applied, command acked', async () => {
    const url = await serve();
    const host = await runRefClient({ url, name: 'Dad', frames: 1 });
    expect(host.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(host.acked).toBe(true);
    expect(host.keys).toContain('players');

    // the host disconnected (its character stays in the room, offline); a second client (another engine) joins by code
    const guest = await runRefClient({ url, name: 'Godot', code: host.code, frames: 2, tier: 'full' });
    expect(guest.code).toBe(host.code);
    expect(guest.members).toBeGreaterThanOrEqual(2);
    expect(guest.players).toBeGreaterThanOrEqual(2);
    expect(guest.frames).toBeGreaterThanOrEqual(2);
    expect(guest.poses).toBeGreaterThan(0);
    expect(guest.acked).toBe(true);
    const st = guest.state as { players: Record<string, unknown> };
    expect(st.players[guest.playerId]).toBeTruthy();
  }, 30000);
});
