/* LIVEOPS S-b7e4cd5 (P0): the server checks live worlds' item / coin invariants every few minutes, read-only, and
   pauses the hourly backup ring for a world that got worse than when it loaded (server/world/room-invariants.ts). */
import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { BACKUP_EVERY_MS, backupKey } from '../server/world/room-backup.ts';
import { INV_EVERY_MS, INV_ROUTE, LOG_MAX, RoomWatch, invariantsRoute } from '../server/world/room-invariants.ts';
import { createGame } from '../shared/create-game.ts';
import type { GameState } from '../shared/types.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let seed = 7;
const random = (n: number) => Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);

/** A unique item copied into the bag twice = the dup_uid an exchange or pickup race would cause. */
function dupe(state: GameState, uid = 'u-dupe-1') {
  state.inventory.push({ id: 'axe', qty: 1, uid, g: 1, dur: 50 } as never, { id: 'axe', qty: 1, uid, g: 1, dur: 50 } as never);
}

describe('RoomWatch (pure)', () => {
  it('first check = baseline; a room that gets worse is logged once and loses backups until it is back', () => {
    const clock = { t: 1_000 };
    const warns: string[] = [];
    const w = new RoomWatch(() => clock.t, INV_EVERY_MS, (m) => warns.push(m));
    const g = createGame({ seed: 3 });
    const r0 = w.maybe('ABC234', g.state, 'family')!;
    expect(r0.count).toBe(0);
    expect(r0.base).toBe(0);
    expect(w.allowBackup('ABC234')).toBe(true);
    dupe(g.state);
    expect(w.maybe('ABC234', g.state, 'family')).toBeNull(); // not due yet
    clock.t += INV_EVERY_MS;
    const r1 = w.maybe('ABC234', g.state, 'family')!;
    expect(r1.kinds.dup_uid).toBe(1);
    expect(r1.worse).toBe(true);
    expect(w.allowBackup('ABC234')).toBe(false);
    expect(warns.at(-1)).toMatch(/family room ABC234: 1 new issue\(s\), now 1: dup_uid×1 — WORSE than at load, backups paused/);
    clock.t += INV_EVERY_MS;
    w.maybe('ABC234', g.state, 'family');
    expect(warns).toHaveLength(1); // unchanged: no new log line
    g.state.inventory.pop();
    clock.t += INV_EVERY_MS;
    expect(w.maybe('ABC234', g.state, 'family')!.worse).toBe(false);
    expect(w.allowBackup('ABC234')).toBe(true);
    expect(warns.at(-1)).toMatch(/back at baseline, backups resume/);
    expect(w.stats()).toMatchObject({ invChecks: 4, invRooms: 1, invIssueRooms: 0, invWorseRooms: 0, invErrors: 0 });
  });

  it('an old save that already carries an issue is its own baseline: backups keep running', () => {
    const w = new RoomWatch(() => 0, INV_EVERY_MS, () => {});
    const g = createGame({ seed: 4 });
    dupe(g.state);
    const r = w.maybe('OLD222', g.state, 'family')!;
    expect(r).toMatchObject({ count: 1, base: 1, worse: false });
    expect(w.allowBackup('OLD222')).toBe(true);
    expect(w.report().rooms.map((x) => x.code)).toEqual(['OLD222']);
  });

  it('read-only and never throws: a check that fails is counted, the world is untouched', () => {
    const w = new RoomWatch(() => 0, INV_EVERY_MS, () => {});
    const g = createGame({ seed: 5 });
    dupe(g.state);
    const before = JSON.stringify(g.state);
    w.maybe('RO2345', g.state, 'family');
    expect(JSON.stringify(g.state)).toBe(before);
    const broken = new Proxy({} as GameState, { get: () => { throw new Error('boom'); } });
    expect(() => w.maybe('BAD234', broken, 'hardcore', true)).not.toThrow();
    expect(w.stats().invErrors).toBe(1);
    expect(w.report().log.at(-1)!.msg).toMatch(/check failed: boom/);
  });

  it('bounded: the log keeps the last LOG_MAX lines, samples ≤ 5, a room that unloads is forgotten', () => {
    let t = 0;
    const w = new RoomWatch(() => t, 1, () => {});
    const g = createGame({ seed: 6 });
    w.maybe('BIG234', g.state, 'family');
    for (let i = 0; i < LOG_MAX + 20; i++) {
      t += 2;
      dupe(g.state, `u${i}`);
      w.maybe('BIG234', g.state, 'family');
    }
    const rep = w.report();
    expect(rep.log).toHaveLength(LOG_MAX);
    expect(rep.rooms[0]!.sample.length).toBeLessThanOrEqual(5);
    expect(rep.rooms[0]!.count).toBe(LOG_MAX + 20);
    w.forget('BIG234');
    expect(w.stats().invRooms).toBe(0);
  });

  it('owner route: closed without a token or with a wrong one, details with the right one; other paths are not ours', () => {
    const w = new RoomWatch(() => 0, INV_EVERY_MS, () => {});
    expect(invariantsRoute('/health', 'GET', undefined, 'tok', w)).toBeNull();
    expect(invariantsRoute(INV_ROUTE, 'GET', 'Bearer tok', undefined, w)!.status).toBe(403);
    expect(invariantsRoute(INV_ROUTE, 'GET', 'Bearer nope', 'tok', w)!.status).toBe(403);
    expect(invariantsRoute(INV_ROUTE, 'POST', 'Bearer tok', 'tok', w)!.status).toBe(405);
    const ok = invariantsRoute(INV_ROUTE, 'GET', 'Bearer tok', 'tok', w)!;
    expect(ok.status).toBe(200);
    expect(JSON.parse(ok.body)).toMatchObject({ ok: true, rooms: [], every: INV_EVERY_MS });
  });
});

describe('Hub: live family world', () => {
  async function setup() {
    const store = memStore();
    const clock = { t: 9_000_000 };
    const hub = new Hub(store, { now: () => clock.t, random });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const h = hub.accept({ send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} });
    const send = (o: unknown) => h.message(JSON.stringify(o));
    await send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' });
    await send({ t: 'createRoom', name: 'Family', mode: 'family' });
    const code = (msgs.find((x) => x.t === 'room') as { room: { code: string } }).room.code;
    const run = async (ms: number) => {
      for (let t = 0; t < ms; t += 50) {
        clock.t += 50;
        await hub.pump();
      }
    };
    return { store, clock, hub, code, run, send };
  }

  it('checks after the autosave, shows counts on /health, pauses the backup ring for a damaged world and resumes it', async () => {
    const { store, clock, hub, code, run, send } = await setup();
    await send({ t: 'cmd', seq: 1, c: { type: 'move', x: 1, z: 0 } });
    await run(600);
    await hub.save();
    expect(hub.stats()).toMatchObject({ invChecks: 1, invRooms: 1, invIssueRooms: 0, invWorseRooms: 0 });
    const good = store.m.get(backupKey(code, 0));
    expect(good).toBeTruthy();

    // the live world gets a duplicated unique item (what a pickup or exchange race would do)
    const st = hub.peekSim(code)!.game.state;
    dupe(st);
    clock.t += Math.max(INV_EVERY_MS, BACKUP_EVERY_MS);
    await run(600);
    await hub.save();
    expect(hub.stats()).toMatchObject({ invIssueRooms: 1, invWorseRooms: 1 });
    expect(store.m.get(backupKey(code, 0))).toBe(good); // the good copy was not pushed out
    expect(store.m.get('sim:' + code)).toContain('u-dupe-1'); // the autosave itself still runs (nothing is lost or changed)
    expect(st.inventory.filter((r) => (r as { uid?: string }).uid === 'u-dupe-1')).toHaveLength(2); // read-only
    const rep = hub.watch.report();
    expect(rep.rooms[0]).toMatchObject({ code, mode: 'family', worse: true });
    expect(rep.log.at(-1)!.msg).toMatch(/WORSE/);

    // fixed (by a later update or the owner's restore): backups resume
    st.inventory.pop();
    clock.t += Math.max(INV_EVERY_MS, BACKUP_EVERY_MS);
    await run(600);
    await hub.save();
    expect(hub.stats().invWorseRooms).toBe(0);
    expect(store.m.get(backupKey(code, 1))).toBe(good); // the ring rotated again
  });

  it('cost: one check of a fresh v1 family world stays well under a frame (budget 20 ms)', async () => {
    const { hub, run, send } = await setup();
    await send({ t: 'cmd', seq: 1, c: { type: 'move', x: 1, z: 0 } });
    await run(300);
    await hub.save();
    const s = hub.stats();
    console.log(`[S-b7e4cd5] invariants check: ${s.invMaxMs} ms`);
    expect(s.invMaxMs).toBeLessThan(20);
  });
});
