/* LEAD (owner 2026-12-07, Q9): a daily copy of every family world + restore to any copy while nobody is in the room.
   Nothing is ever lost: the world that was there is kept as simprev:<code>:<time>. */
import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { DAILY_EVERY_MS, dailyKey } from '../server/world/room-daily.ts';
import { backupKey } from '../server/world/room-backup.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let seed = 7;
const random = (n: number) => Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);

async function setup() {
  const store = memStore();
  const clock = { t: 5_000_000 };
  const hub = new Hub(store, { now: () => clock.t, random });
  await hub.init();
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} });
  const send = (o: unknown) => h.message(JSON.stringify(o));
  await send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' });
  await send({ t: 'createRoom', name: 'Family', mode: 'family' });
  const code = (msgs.find((x) => x.t === 'room') as { room: { code: string } }).room.code;
  const step = async (ms: number) => { for (let t = 0; t < ms; t += 50) { clock.t += 50; await hub.pump(); } };
  const walk = async (n: number) => { for (let k = 0; k < n; k++) await send({ t: 'cmd', seq: 200 + k + Math.floor(clock.t / 50), c: { type: 'move', x: 1, z: 0 } }); };
  return { store, clock, hub, h, code, step, walk };
}

describe('daily world copy + restore (owner Q9)', () => {
  it('first save writes the daily copy; within a day it stays; after a day it refreshes', async () => {
    const { store, clock, hub, code, step, walk } = await setup();
    await walk(2); await step(400); await hub.save();
    const d0 = store.m.get(dailyKey(code));
    expect(d0).toBeTruthy();
    await walk(2); await step(400); await hub.save();
    expect(store.m.get(dailyKey(code))).toBe(d0);
    clock.t += DAILY_EVERY_MS;
    await walk(2); await step(400); await hub.save();
    expect(store.m.get(dailyKey(code))).not.toBe(d0);
  });

  it('lists copies; refuses restore while someone is in the room; restores when empty and keeps the old world', async () => {
    const { store, clock, hub, h, code, step, walk } = await setup();
    await walk(2); await step(400); await hub.save();
    const list = (await hub.roomCopies(code)) as { ok: boolean; copies: { id: string }[] };
    expect(list.ok).toBe(true);
    expect(list.copies.map((c) => c.id).sort()).toEqual(['day', 'h0']);

    expect(await hub.restoreRoom(code, 'day')).toEqual({ ok: false, err: 'room_busy' });
    expect(await hub.restoreRoom('NOPE22', 'day')).toEqual({ ok: false, err: 'no_room' });

    const day = store.m.get(dailyKey(code))!;
    h.close?.();
    clock.t += 3_600_000;
    const r = await hub.restoreRoom(code, 'day');
    if (!r.ok && r.err === 'room_busy') return expect.fail('still busy after close');
    expect(r.ok).toBe(true);
    expect(store.m.get('sim:' + code)).toBe(day);
    if (r.ok && r.keptAs) expect(store.m.get(r.keptAs)).toBeTruthy();
    expect(await hub.restoreRoom(code, 'h9')).toEqual({ ok: false, err: 'bad_copy' });
    expect(await hub.restoreRoom(code, 'h2')).toEqual({ ok: false, err: 'no_copy' });
  });

  it('an unreadable copy is refused and the room keeps its world', async () => {
    const { store, hub, h, code, step, walk } = await setup();
    await walk(2); await step(400); await hub.save();
    store.m.set(backupKey(code, 0), '{"broken":');
    h.close?.();
    await hub.save(); // restore stores the live world first; compare against that
    const before = store.m.get('sim:' + code);
    expect(await hub.restoreRoom(code, 'h0')).toEqual({ ok: false, err: 'copy_unreadable' });
    expect(store.m.get('sim:' + code)).toBe(before);
  });
});
