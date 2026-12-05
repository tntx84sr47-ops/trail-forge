/* COMBAT — room backups + automatic restore. The hub keeps an hourly ring of 3 good copies per room; a damaged stored world
   opens from the newest copy that loads, the damaged bytes are kept under simbad:, and players hear about it. */
import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { BACKUP_EVERY_MS, RoomBackups, backupKey } from '../server/world/room-backup.ts';
import { RoomSim } from '../server/world/room-sim.ts';

type Snap = { state: Record<string, unknown> };
function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let seed = 99;
const random = (n: number) => Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
const damage = (snap: string) => {
  const s = JSON.parse(snap) as Snap;
  s.state.resources = {};
  return JSON.stringify(s);
};

async function setup() {
  const store = memStore();
  const clock = { t: 9_000_000 };
  const hub = new Hub(store, { now: () => clock.t, random });
  await hub.init();
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} });
  const send = (o: unknown) => h.message(JSON.stringify(o));
  await send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' });
  const token = (msgs.find((x) => x.t === 'welcome') as { token: string }).token;
  await send({ t: 'createRoom', name: 'Family', mode: 'family' });
  const code = (msgs.find((x) => x.t === 'room') as { room: { code: string } }).room.code;
  const run = async (hb: Hub, ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      clock.t += 50;
      await hb.pump();
    }
  };
  const walk = async (n: number) => {
    for (let k = 0; k < n; k++) await send({ t: 'cmd', seq: 100 + k, c: { type: 'move', x: 1, z: 0 } });
  };
  return { store, clock, hub, token, code, run, walk };
}
async function reconnect(store: Store, clock: { t: number }, token: string) {
  const hub = new Hub(store, { now: () => clock.t, random });
  await hub.init();
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} });
  await h.message(JSON.stringify({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero', token }));
  return { hub, msgs };
}
const toastsOf = (msgs: Record<string, unknown>[]) =>
  msgs.filter((x) => x.t === 'ev').flatMap((x) => (x as { list: { key?: string }[] }).list.map((e) => e.key));

describe('room backup ring', () => {
  it('first autosave makes copy 0; within the hour nothing rotates; after an hour copies shift 0→1→2', async () => {
    const { store, clock, hub, code, run, walk } = await setup();
    await walk(3);
    await run(hub, 600);
    await hub.save();
    const first = store.m.get(backupKey(code, 0));
    expect(first).toBeTruthy();
    await walk(3);
    await run(hub, 600);
    await hub.save();
    expect(store.m.get(backupKey(code, 0))).toBe(first);
    expect(store.m.has(backupKey(code, 1))).toBe(false);
    clock.t += BACKUP_EVERY_MS;
    await walk(3);
    await run(hub, 600);
    await hub.save();
    expect(store.m.get(backupKey(code, 1))).toBe(first);
    expect(store.m.get(backupKey(code, 0))).not.toBe(first);
  });

  it('hub restart with a damaged stored world: opens from the newest good copy, keeps the damaged bytes, tells the player', async () => {
    const { store, clock, hub, token, code, run, walk } = await setup();
    await walk(3);
    await run(hub, 600);
    await hub.save();
    const good = store.m.get(backupKey(code, 0))!;
    const bad = damage(store.m.get('sim:' + code)!);
    store.m.set('sim:' + code, bad);
    const orig = console.warn;
    console.warn = () => {};
    try {
      const { hub: hub2, msgs } = await reconnect(store, clock, token);
      const sim = hub2.peekSim(code)!;
      expect(sim.loadFailed).toBe(false);
      expect(sim.restoredFrom).toBe(0);
      await run(hub2, 600);
      expect(toastsOf(msgs)).toContain('toast.room_restored');
      const kept = [...store.m.entries()].filter(([k]) => k.startsWith(`simbad:${code}:`));
      expect(kept.map(([, v]) => v)).toEqual([bad]);
      await hub2.save();
      expect(store.m.get('sim:' + code)).not.toBe(bad);
      expect(new RoomSim({ seed: 1, save: store.m.get('sim:' + code) }).loadFailed).toBe(false);
      void good;
    } finally {
      console.warn = orig;
    }
  });

  it('every copy damaged: the room stays refused, the stored bytes are kept, and a refused room never backs up', async () => {
    const { store, clock, hub, token, code, run, walk } = await setup();
    await walk(3);
    await run(hub, 600);
    await hub.save();
    const bad = damage(store.m.get('sim:' + code)!);
    store.m.set('sim:' + code, bad);
    store.m.set(backupKey(code, 0), damage(store.m.get(backupKey(code, 0))!));
    const bak0 = store.m.get(backupKey(code, 0));
    const orig = console.warn;
    console.warn = () => {};
    try {
      const { hub: hub2, msgs } = await reconnect(store, clock, token);
      expect(hub2.peekSim(code)!.loadFailed).toBe(true);
      clock.t += BACKUP_EVERY_MS * 2;
      await run(hub2, 600);
      await hub2.save();
      expect(toastsOf(msgs)).toContain('toast.room_not_loaded');
      expect(store.m.get('sim:' + code)).toBe(bad);
      expect(store.m.get(backupKey(code, 0))).toBe(bak0);
      expect(store.m.has(backupKey(code, 1))).toBe(false);
    } finally {
      console.warn = orig;
    }
  });

  it('drop removes the backups of a deleted room', async () => {
    const store = memStore();
    const b = new RoomBackups(store, () => 0);
    store.m.set(backupKey('ABCDEF', 0), 'x');
    store.m.set(backupKey('ABCDEF', 2), 'y');
    store.m.set('simbak:ABCDEF:t', '0');
    await b.drop('ABCDEF');
    expect([...store.m.keys()]).toEqual([]);
  });
});
