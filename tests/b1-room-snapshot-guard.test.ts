/* COMBAT — room snapshot shape guard (ITEMS I10 suggestion). A damaged room snapshot used to load and then crash the room
   at load, at the first join or on the first tick. Now RoomSim refuses it before it touches the game, runs a fresh world,
   and save() hands the original bytes back (a family world is never overwritten). Real snapshots load untouched. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { snapshotProblems } from '../server/world/snapshot-guard.ts';

type Snap = { state: Record<string, unknown> };
function played(worldV: 1 | 2): string {
  const r = new RoomSim({ seed: 21, worldV });
  r.join('ann', { profile: 'adult', char: 'hero' });
  r.join('mia', { profile: 'child', char: 'hero' });
  for (let k = 0; k < 40; k++) {
    r.command('ann', { type: 'move', x: 1, z: 0.3 } as never);
    r.command('mia', { type: 'move', x: -0.5, z: 1 } as never);
    r.advance(0.25);
    r.takeEvents();
  }
  r.leave?.('mia');
  return r.save();
}
function run(r: RoomSim) {
  r.join('ann', { profile: 'adult', char: 'hero' });
  for (let i = 0; i < 12; i++) {
    r.command('ann', { type: 'move', x: 1, z: 0 } as never);
    r.advance(0.25);
    r.takeEvents();
  }
}

const DAMAGE: Record<string, (s: Snap) => void> = {
  'players = 5': (s) => (s.state.players = 5),
  'slices = null': (s) => (s.state.slices = null),
  'resources = {}': (s) => (s.state.resources = {}),
  'builds = [null]': (s) => (s.state.builds = [null]),
  'villages = "v"': (s) => (s.state.villages = 'v'),
  'combat = 3': (s) => (s.state.combat = 3),
  'player = null': (s) => (s.state.player = null),
  'labor = null': (s) => (s.state.labor = null),
  'inventory = "x"': (s) => (s.state.inventory = 'x'),
  'a player = "x"': (s) => (s.state.players = { ...(s.state.players as object), ann: 'x' }),
};

describe('room snapshot guard', () => {
  const good1 = played(1);
  it.each(Object.keys(DAMAGE))('%s: refused, room runs a fresh world, the bytes come back verbatim', (name) => {
    const s = JSON.parse(good1) as Snap;
    DAMAGE[name]!(s);
    const bad = JSON.stringify(s);
    const r = new RoomSim({ seed: 21, save: bad });
    expect(r.loadFailed).toBe(true);
    expect(r.loadProblems.length).toBeGreaterThan(0);
    expect(() => run(r)).not.toThrow();
    expect(r.save()).toBe(bad);
  });

  it('every snapshot the game writes (v1 and v2, played by two members) passes and loads', () => {
    for (const v of [1, 2] as const) {
      const saved = v === 1 ? good1 : played(2);
      const tmpl = (JSON.parse(new RoomSim({ seed: 21, worldV: v }).save()) as Snap).state;
      expect(snapshotProblems(JSON.parse(saved), tmpl)).toEqual([]);
      const r = new RoomSim({ seed: 21, save: saved });
      expect(r.loadFailed).toBe(false);
      expect(r.save()).toBe(saved);
      expect(() => run(r)).not.toThrow();
    }
  });

  it('an older snapshot with missing fields still loads (the game fills defaults)', () => {
    const s = JSON.parse(good1) as Snap;
    delete s.state.terrainDelta;
    delete s.state.market;
    const r = new RoomSim({ seed: 21, save: JSON.stringify(s) });
    expect(r.loadProblems).toEqual([]);
  });
});

describe('a refused snapshot is announced, not silent', () => {
  const good1 = played(1);
  it('whoever joins gets the RU/EN toast "world kept safe"; a good snapshot gives none', () => {
    const s = JSON.parse(good1) as Snap;
    s.state.labor = null;
    const r = new RoomSim({ seed: 21, save: JSON.stringify(s) });
    r.join('ann', { profile: 'adult', char: 'hero' });
    const keys = (r.takeEvents().byPlayer.ann ?? []).map((e) => (e as { key?: string }).key);
    expect(keys).toContain('toast.room_not_loaded');
    const ok = new RoomSim({ seed: 21, save: good1 });
    ok.join('ann', { profile: 'adult', char: 'hero' });
    expect((ok.takeEvents().byPlayer.ann ?? []).map((e) => (e as { key?: string }).key)).not.toContain('toast.room_not_loaded');
  });

  it('hub restart with a damaged stored room: logs it, tells the player, and the stored bytes survive the autosave', async () => {
    const { Hub } = await import('../server/world/hub.ts');
    const m = new Map<string, string>();
    const store = { get: async (k: string) => m.get(k), put: async (k: string, v: string) => void m.set(k, v) };
    let clock = 5_000_000;
    let seed = 7;
    const random = (n: number) => Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
    const client = (hub: InstanceType<typeof Hub>) => {
      const msgs: Record<string, unknown>[] = [];
      const h = hub.accept({ send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} });
      return { msgs, send: (o: unknown) => h.message(JSON.stringify(o)) };
    };
    const hub1 = new Hub(store, { now: () => clock, random });
    await hub1.init();
    const dad = client(hub1);
    await dad.send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' });
    const token = (dad.msgs.find((x) => x.t === 'welcome') as { token: string }).token;
    await dad.send({ t: 'createRoom', name: 'Family', mode: 'family' });
    const code = (dad.msgs.find((x) => x.t === 'room') as { room: { code: string } }).room.code;
    for (let t = 0; t < 1000; t += 50) { clock += 50; await hub1.pump(); }
    await hub1.save();
    const s = JSON.parse(m.get('sim:' + code)!) as Snap;
    s.state.resources = {};
    const bad = JSON.stringify(s);
    m.set('sim:' + code, bad);
    for (const k of [...m.keys()]) if (k.startsWith('simbak:')) m.delete(k); // no good copy to restore from (room-backup.ts)

    const warn: unknown[][] = [];
    const orig = console.warn;
    console.warn = (...a: unknown[]) => void warn.push(a);
    try {
      const hub2 = new Hub(store, { now: () => clock, random });
      await hub2.init();
      const dad2 = client(hub2);
      await dad2.send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero', token });
      for (let t = 0; t < 1000; t += 50) { clock += 50; await hub2.pump(); }
      await hub2.save();
      expect(warn.some((a) => String(a.join(' ')).includes('snapshot not loaded'))).toBe(true);
      const toasts = dad2.msgs.filter((x) => x.t === 'ev').flatMap((x) => (x as { list: { key?: string }[] }).list.map((e) => e.key));
      expect(toasts).toContain('toast.room_not_loaded');
      expect(m.get('sim:' + code)).toBe(bad);
    } finally {
      console.warn = orig;
    }
  });
});
