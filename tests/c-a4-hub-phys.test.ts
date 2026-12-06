// C-A4 stage 2: the hub opens physics rooms when asked (node-server TF_PHYS=1) and frees them when a room is deleted.
import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { preloadRoomPhys } from '../shared/physics/room-phys.ts';
import { MAX_PHYS_ROOMS } from '../server/world/phys-cap.ts';

function memStore(): Store {
  const m = new Map<string, string>();
  return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let clock = 5_000_000;
const rnd = (() => {
  let s = 99;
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
  };
}

async function openRoom(hub: Hub, name: string) {
  const c = client(hub);
  await c.send({ t: 'hello', v: 2, name, profile: 'adult', char: 'hero' });
  clock += 2000;
  await c.send({ t: 'createRoom', name, mode: 'hardcore', pin: '1234' });
  const got = c.take('room') as { room: { code: string } } | null;
  if (!got) throw new Error('no room: ' + JSON.stringify(c.msgs.map((m) => m.t)) + ' ' + JSON.stringify(c.msgs.find((m) => m.t === 'welcome')));
  const room = got.room;
  return { c, code: room.code };
}

describe('C-A4 stage 2: hub physics rooms', () => {
  it('default hub: rooms without physics', async () => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const { code } = await openRoom(hub, 'Plain');
    expect(hub.peekSim(code)!.phys).toBeNull();
    expect(hub.peekSim(code)!.mobPhys).toBeNull();
    expect(hub.stats().physRooms).toBe(0);
  });

  it('TF_PHYS hub: every room gets player + mob physics live from tick 0; deleting the room frees both', async () => {
    await preloadRoomPhys();
    const hub = new Hub(memStore(), { now: () => clock, random: rnd, room: { phys: true, mobPhys: true } });
    await hub.init();
    const { c, code } = await openRoom(hub, 'Phys');
    const sim = hub.peekSim(code)!;
    expect(sim.phys).not.toBeNull();
    expect(sim.mobPhys).not.toBeNull();
    expect(hub.stats().physRooms).toBe(1);
    for (let i = 0; i < 40; i++) {
      clock += 50;
      await hub.pump();
    }
    expect(sim.phys!.stats.ready).toBe(true);
    await c.send({ t: 'deleteRoom', code, confirm: code, pin: '1234' });
    expect(c.take('roomDeleted')).toBeTruthy();
    expect(hub.peekSim(code)).toBeFalsy();
    expect(sim.mobPhys).toBeNull(); // disposed
    expect(hub.stats().physRooms).toBe(0);
  });

  it(`cap: at most ${MAX_PHYS_ROOMS} physics rooms per process (Jolt's one WASM heap holds ~10 worlds); more rooms run rules-only and nothing breaks`, async () => {
    await preloadRoomPhys();
    const hub = new Hub(memStore(), { now: () => clock, random: rnd, room: { phys: true, mobPhys: true } });
    await hub.init();
    const rss0 = process.memoryUsage().rss;
    const codes: string[] = [];
    for (let i = 0; i < MAX_PHYS_ROOMS + 3; i++) codes.push((await openRoom(hub, `R${i}`)).code);
    for (let i = 0; i < 20; i++) {
      clock += 50;
      await hub.pump();
    }
    const mb = (process.memoryUsage().rss - rss0) / 1048576;
    console.log(`C-A4: ${codes.length} rooms, ${hub.stats().physRooms} with physics → rss +${mb.toFixed(1)} MB`);
    expect(hub.stats().physRooms).toBe(MAX_PHYS_ROOMS);
    expect(hub.peekSim(codes[codes.length - 1]!)!.mobPhys).toBeNull();
    for (const c of codes) expect(hub.peekSim(c)!.game.state.tickNo).toBeGreaterThan(0); // every room ticks
  });
});
