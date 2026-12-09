/* LEAD S-f8d1b6b: the stored world is copied byte-for-byte BEFORE a load rewrites it (save migration / normalisation).
   load -> save is byte-identical for a current world, so "differs after load" == "the engine changed it". Ring of 2,
   one-call restore through the existing restoreRoom (pre0 / pre1); nothing is ever lost. */
import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { keepPreMigration, preKey, PRE_SLOTS } from '../server/world/room-daily.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let seed = 11;
const random = (n: number) => Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);

const current = (): string => {
  const a = new RoomSim({ seed: 3 });
  a.join('dad', { profile: 'adult', char: 'hero' });
  a.advance(2);
  return a.save();
};
/** An older-format world: the market block is missing, the load rebuilds it (verified: loads fine, bytes change). */
const legacy = (n = 0): string => {
  const j = JSON.parse(current()) as { state: Record<string, unknown> };
  delete j.state.market;
  j.state.coins = 1000 + n; // makes each legacy world distinct
  return JSON.stringify(j);
};
const open = (save: string) => new RoomSim({ seed: 3, save });

describe('copy before a migration', () => {
  it('a current world opens unchanged: no copy', async () => {
    const store = memStore();
    const saved = current();
    expect(await keepPreMigration(store, () => 1, 'ABCD', saved, open(saved))).toBe(false);
    expect(store.m.size).toBe(0);
  });

  it('a world the load rewrote is kept byte-for-byte; reopening the same stored world adds nothing', async () => {
    const store = memStore();
    const saved = legacy();
    const sim = open(saved);
    expect(sim.loadFailed).toBe(false);
    expect(sim.save()).not.toBe(saved);
    expect(await keepPreMigration(store, () => 5, 'ABCD', saved, sim)).toBe(true);
    expect(store.m.get(preKey('ABCD', 0))).toBe(saved);
    expect(await keepPreMigration(store, () => 6, 'ABCD', saved, open(saved))).toBe(false);
    expect(store.m.has(preKey('ABCD', 1))).toBe(false);
  });

  it('keeps the two newest; a third pushes the oldest out', async () => {
    const store = memStore();
    const w = [legacy(1), legacy(2), legacy(3)];
    for (const s of w) await keepPreMigration(store, () => 1, 'ABCD', s, open(s));
    expect(PRE_SLOTS).toBe(2);
    expect(store.m.get(preKey('ABCD', 0))).toBe(w[2]);
    expect(store.m.get(preKey('ABCD', 1))).toBe(w[1]);
  });

  it('no copy for a refused world, a world restored from a backup, or no stored world', async () => {
    const store = memStore();
    const bad = '{"not":"a world"';
    const failed = open(bad);
    expect(failed.loadFailed).toBe(true);
    expect(await keepPreMigration(store, () => 1, 'ABCD', bad, failed)).toBe(false);
    const s = legacy();
    const restored = open(s);
    restored.restoredFrom = 0;
    expect(await keepPreMigration(store, () => 1, 'ABCD', s, restored)).toBe(false);
    expect(await keepPreMigration(store, () => 1, 'ABCD', undefined, open(s))).toBe(false);
    expect(store.m.size).toBe(0);
  });

  it('a failing store never breaks opening a room', async () => {
    const store: Store = { get: async () => { throw new Error('down'); }, put: async () => { throw new Error('down'); } };
    const s = legacy();
    expect(await keepPreMigration(store, () => 1, 'ABCD', s, open(s))).toBe(false);
  });
});

describe('hub: open a legacy family world, then put it back to the copy', () => {
  it('the hub keeps simpre on open; listed as pre0; restore returns the original bytes and keeps the migrated world as simprev', async () => {
    const store = memStore();
    const clock = { t: 9_000_000 };
    const hub = new Hub(store, { now: () => clock.t, random });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const h = hub.accept({ send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} });
    await h.message(JSON.stringify({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' }));
    await h.message(JSON.stringify({ t: 'createRoom', name: 'Family', mode: 'family' }));
    const code = (msgs.find((x) => x.t === 'room') as { room: { code: string } }).room.code;
    await hub.save();
    const legacyBytes = (() => { const j = JSON.parse(store.m.get('sim:' + code)!) as { state: Record<string, unknown> }; delete j.state.market; return JSON.stringify(j); })();
    // a fresh hub process (a deploy) on the same store, holding the older-format world
    store.m.set('sim:' + code, legacyBytes);
    const hub2 = new Hub(store, { now: () => clock.t, random });
    await hub2.init();
    await (hub2 as unknown as { sim(c: string): Promise<unknown> }).sim(code);
    expect(store.m.get(preKey(code, 0))).toBe(legacyBytes);

    const list = (await hub2.roomCopies(code)) as { ok: boolean; copies: { id: string; at: number | null }[] };
    const pre = list.copies.find((c) => c.id === 'pre0');
    expect(pre).toBeTruthy();
    expect(pre!.at).toBe(clock.t);

    (hub2 as unknown as { dirty: Set<string> }).dirty.add(code); // as after any play: the room is autosaved
    await hub2.save(); // the migrated world is now what is stored
    const migrated = store.m.get('sim:' + code)!;
    expect(migrated).not.toBe(legacyBytes);
    const res = await hub2.restoreRoom(code, 'pre0');
    expect(res.ok).toBe(true);
    expect(store.m.get('sim:' + code)).toBe(legacyBytes);
    const keptAs = (res as { keptAs: string | null }).keptAs;
    expect(keptAs).toBeTruthy();
    expect(store.m.get(keptAs!)).toBe(migrated);
  });
});
