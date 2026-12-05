import { describe, it, expect } from 'vitest';
import { Hub, PROTOCOL, type Store } from '../server/world/hub.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let clock = 7_000_000;
const rnd = (() => {
  let s = 4242;
  return (n: number) => Uint8Array.from({ length: n }, () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
})();
function client(hub: Hub) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  return {
    msgs,
    send: (o: unknown) => h.message(JSON.stringify(o)),
    take: (t: string) => {
      const i = msgs.findIndex((m) => m.t === t);
      return i >= 0 ? msgs.splice(i, 1)[0]! : null;
    },
    close: h.close,
  };
}
const hello = (c: ReturnType<typeof client>, name: string, o: Record<string, unknown> = {}) => c.send({ t: 'hello', v: PROTOCOL, name, profile: 'adult', char: 'hero', ...o });
type RoomMsg = { room: { code: string; worldV: number } };

async function makeRoom(hub: Hub, worldV?: unknown) {
  const host = client(hub);
  await hello(host, 'Host');
  const token = (host.take('welcome') as { token: string }).token;
  await host.send({ t: 'createRoom', mode: 'family', name: 'F', ...(worldV === undefined ? {} : { worldV }) });
  const room = (host.take('room') as RoomMsg).room;
  return { host, token, room };
}

describe('W7 hub: online rooms carry their world version (L14)', () => {
  it('createRoom {worldV: 2} builds a v2 world for host and guest; default and junk stay v1', async () => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const v2 = await makeRoom(hub, 2);
    expect(v2.room.worldV).toBe(2);
    expect(hub.peekSim(v2.room.code)!.game.state.worldV).toBe(2);
    const g = client(hub);
    await hello(g, 'Guest');
    await g.send({ t: 'joinRoom', code: v2.room.code });
    expect((g.take('room') as RoomMsg).room.worldV).toBe(2);
    for (const junk of [undefined, 1, 3, 'x', { v: 2 }, null]) {
      const r = await makeRoom(hub, junk);
      expect(r.room.worldV, String(junk)).toBe(1);
      expect(hub.peekSim(r.room.code)!.game.state.worldV ?? 1).toBe(1);
    }
  });

  it('a v2 room stays v2 after a server restart (meta + snapshot); a v1 room record is unchanged', async () => {
    const store = memStore();
    const hub = new Hub(store, { now: () => clock, random: rnd });
    await hub.init();
    const v2 = await makeRoom(hub, 2);
    const v1 = await makeRoom(hub);
    hub.peekSim(v2.room.code)!.game.state.captureScore = 77; // something to find again
    await hub.save();
    const meta = [...store.m.entries()].find(([k]) => !k.startsWith('sim:'))![1];
    expect(meta).toContain('"worldV":2');
    expect(meta.match(/"worldV"/g)!.length).toBe(1); // the v1 room record has no field (as before)
    // restart: a new hub on the same store
    const hub2 = new Hub(store, { now: () => clock + 1000, random: rnd });
    await hub2.init();
    for (const [r, want] of [[v2, 2], [v1, 1]] as const) {
      const c = client(hub2);
      await hello(c, 'Host', { token: r.token });
      const room = (c.take('room') as RoomMsg | null)?.room;
      expect(room?.code).toBe(r.room.code);
      expect(room!.worldV).toBe(want);
      expect(hub2.peekSim(r.room.code)!.game.state.worldV ?? 1).toBe(want);
    }
    expect(hub2.peekSim(v2.room.code)!.game.state.captureScore).toBe(77);
  });
});
