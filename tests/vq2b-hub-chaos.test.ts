/**
 * LIVEOPS VQ2-b (COMBAT) — hub crash chaos. The real room hub (server/world/hub.ts) in-process with fake sockets:
 * a family of three connects, plays, drops, reconnects with its tokens; at random the server process "dies" part-way
 * through an autosave (the store takes only the first k writes of that save; with `torn` the last one lands half-written)
 * and a new hub starts on the same store. After every restart and every action:
 *  - the room and every member who had been saved come back (same player id for the same token);
 *  - the world is never reset or lost: it opens at the stored snapshot's tick, which is never older than the last save
 *    that finished; a torn snapshot opens from the backup ring with the "restored" toast, never as a fresh world;
 *  - every character in the world is known to the hub's roster (meta is written before worlds, so no orphans);
 *  - offline members never lose hp; shared/invariants.ts holds.
 */
import { describe, expect, it, vi } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { parseMeta } from '../server/world/room-backup.ts';
import { checkInvariants } from '../shared/invariants.ts';
import type { GameState } from '../shared/types.ts';

type Msg = Record<string, unknown> & { t: string };
interface CrashStore extends Store {
  m: Map<string, string>;
  /** Writes still allowed before the process dies (null = healthy). */
  left: number | null;
  torn: boolean;
  dead: boolean;
}
function crashStore(): CrashStore {
  const m = new Map<string, string>();
  const s: CrashStore = {
    m,
    left: null,
    torn: false,
    dead: false,
    get: async (k) => m.get(k),
    put: async (k, v) => {
      if (s.dead) return; // the process is gone: nothing more reaches the disk
      if (s.left !== null && s.left-- <= 0) {
        s.dead = true;
        if (s.torn) m.set(k, v.slice(0, Math.floor(v.length / 2)));
        return;
      }
      m.set(k, v);
    },
    del: async (k) => void m.delete(k),
  };
  return s;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Person {
  name: string;
  profile: 'adult' | 'child';
  char: 'hero' | 'jacqueline';
  token?: string;
  pid?: string;
  h?: ReturnType<Hub['accept']> | null;
  msgs: Msg[];
}

const sliceOf = (s: GameState, id: string) => (id === s.activeId ? (s as unknown as GameState['slices'][string]) : s.slices[id]);
type HubInside = { sims: Map<string, RoomSim>; rooms: Record<string, { members: string[] }>; players: Record<string, { token: string }> };
const inside = (h: Hub) => h as unknown as HubInside;
const tickOf = (snap: string | undefined) => {
  if (!snap) return -1;
  const r = new RoomSim({ save: snap });
  return r.loadFailed ? -2 : r.game.state.tickNo;
};

interface Run {
  violations: string[];
  restarts: number;
  torn: number;
  restored: number;
  reconnects: number;
  tornMeta: number;
}

async function chaos(seed: number, steps: number): Promise<Run> {
  const R = rng(seed);
  const violations: string[] = [];
  let act = 0;
  const bad = (msg: string) => {
    if (violations.length < 12) violations.push(`#${act} ${msg}`);
  };
  let rs = seed;
  const random = (n: number) => Uint8Array.from({ length: n }, () => ((rs = (rs * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
  const store = crashStore();
  const clock = { t: 9_000_000 };
  let hub = new Hub(store, { now: () => clock.t, random });
  await hub.init();
  const fam: Person[] = [
    { name: 'Dad', profile: 'adult', char: 'hero', msgs: [] },
    { name: 'Mom', profile: 'adult', char: 'hero', msgs: [] },
    { name: 'Kid', profile: 'child', char: 'jacqueline', msgs: [] },
  ];
  let code = '';
  /** Tick of the world at the last save that finished with a healthy store. */
  let savedTick = -1;
  /** hp of each member when they went offline. */
  const sleepHp = new Map<string, number>();
  let restarts = 0;
  let torn = 0;
  let restored = 0;
  let reconnects = 0;
  let tornMeta = 0;

  const send = async (p: Person, o: unknown) => p.h && (await p.h.message(JSON.stringify(o)));
  const connect = async (p: Person) => {
    p.msgs = [];
    p.h = hub.accept({ send: (d) => p.msgs.push(JSON.parse(d) as Msg), close: () => {} });
    await send(p, { t: 'hello', v: 2, name: p.name, profile: p.profile, char: p.char, ...(p.token ? { token: p.token } : {}) });
    const w = p.msgs.find((x) => x.t === 'welcome') as { token: string; playerId: string } | undefined;
    if (!w) return bad(`${p.name}: no welcome`);
    if (p.pid && w.playerId !== p.pid && inside(hub).players[w.playerId]?.token === p.token) bad(`${p.name}: id changed ${p.pid} → ${w.playerId}`);
    p.token = w.token;
    p.pid = w.playerId;
    if (!code) {
      await send(p, { t: 'createRoom', name: 'Family', mode: 'family' });
      code = (p.msgs.find((x) => x.t === 'room') as { room: { code: string } } | undefined)?.room.code ?? '';
      if (!code) bad('room not created');
    } else if (!p.msgs.some((x) => x.t === 'snap')) {
      clock.t += 2000; // the join throttle
      await send(p, { t: 'joinRoom', code });
    }
    if (p.msgs.some((x) => x.t === 'snap')) {
      sleepHp.delete(p.pid);
      reconnects++;
    }
  };
  const drop = (p: Person) => {
    const sim = inside(hub).sims.get(code);
    const v = sim && p.pid ? sliceOf(sim.game.state, p.pid)?.vitals : undefined;
    p.h?.close();
    p.h = null;
    if (p.pid && v && !sim!.isOnline(p.pid)) sleepHp.set(p.pid, v.hp);
  };
  const run = async (ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      clock.t += 50;
      await hub.pump();
    }
  };
  const check = () => {
    const sim = inside(hub).sims.get(code);
    if (!sim) return;
    const s = sim.game.state;
    const roster = inside(hub).players;
    for (const id of Object.keys(s.players)) {
      if (!roster[id] && id !== 'p1') bad(`orphan character ${id} (not in the hub roster)`);
      const sl = sliceOf(s, id);
      if (!sl) continue;
      const p = sl.player.position;
      if (![p.x, p.y, p.z, sl.vitals.hp].every(Number.isFinite)) bad(`${id} NaN pos/hp`);
      const was = sleepHp.get(id);
      if (was !== undefined && !s.players[id]!.online && sl.vitals.hp < was - 1e-9) bad(`offline ${id} lost hp ${was} → ${sl.vitals.hp}`);
    }
    for (const i of checkInvariants(s)) bad(`invariant ${i.kind} ${i.where} ${i.detail}`);
  };

  await connect(fam[0]!);
  for (act = 1; act <= steps; act++) {
    const r = R();
    const p = fam[Math.floor(R() * fam.length)]!;
    if (r < 0.12) {
      if (!p.h) await connect(p);
    } else if (r < 0.2) {
      if (p.h) drop(p);
    } else if (r < 0.55) {
      const c = [
        { type: 'move', x: R() * 2 - 1, z: R() * 2 - 1, sprint: R() < 0.3 },
        { type: 'move', x: 0, z: 0 },
        { type: 'look', yaw: R() * 6.28, pitch: 0 },
        { type: 'hotbar', slot: Math.floor(R() * 8) },
        { type: 'strike' },
        { type: 'jump' },
      ][Math.floor(R() * 6)];
      await send(p, { t: 'cmd', seq: act, c });
    } else if (r < 0.85) {
      await run(50 + Math.floor(R() * 40) * 50);
    } else if (r < 0.9) {
      // a save that finishes on a healthy store: the floor for any later restart
      clock.t += 10_000;
      await hub.save();
      const sim = inside(hub).sims.get(code);
      if (sim) savedTick = sim.game.state.tickNo;
    } else if (r < 0.92) {
      clock.t += 3600_000; // an hour passes: the backup ring rotates on the next save
      await run(100);
    } else {
      // the process dies part-way through an autosave, then a new hub starts on the same store
      store.left = Math.floor(R() * 4);
      store.torn = R() < 0.35;
      clock.t += 10_000;
      await run(100); // the autosave runs into the crash
      await hub.save();
      const wasTorn = store.torn && store.dead;
      for (const q of fam) q.h = null; // every socket dies with the process
      for (const sim of inside(hub).sims.values()) {
        for (const [id, m] of Object.entries(sim.game.state.players)) if (m.online) sleepHp.delete(id);
        sim.dispose();
      }
      store.left = null;
      store.dead = false;
      store.torn = false;
      const snap = store.m.get('sim:' + code);
      const want = tickOf(snap);
      // what reached the disk: a room or a player that no finished meta write ever held is legitimately unknown
      // (a torn roster opens its copy: room-backup.ts loadMeta)
      const meta = parseMeta<{ token: string }, unknown>(store.m.get('meta')) ?? parseMeta<{ token: string }, unknown>(store.m.get('meta:bak')) ?? { players: {}, rooms: {} };
      if (store.m.has('meta') && !parseMeta(store.m.get('meta'))) tornMeta++;
      for (const q of fam) if (q.pid && meta.players[q.pid]?.token !== q.token) Object.assign(q, { pid: undefined, token: undefined });
      if (code && !meta.rooms[code]) {
        code = ''; // created and lost within one autosave period (10 s): nothing of it was ever stored
        savedTick = -1;
        sleepHp.clear();
      }
      hub = new Hub(store, { now: () => clock.t, random });
      await hub.init();
      restarts++;
      if (code && !inside(hub).rooms[code]) bad('restart: the room is gone');
      if (!code) {
        continue;
      }
      // the first member back opens the world
      const first = fam.find((q) => q.pid && inside(hub).rooms[code]?.members.includes(q.pid)) ?? fam[0]!;
      await connect(first);
      const sim = inside(hub).sims.get(code);
      if (!sim) {
        bad('restart: world not opened');
        continue;
      }
      if (sim.loadFailed) bad('restart: world not loaded');
      const opened = sim.game.state.tickNo;
      if (want === -2 || sim.restoredFrom !== null) {
        // a torn snapshot: opened from the newest good backup, and the players hear about it
        restored++;
        if (sim.restoredFrom === null) bad('restart: torn snapshot not restored from a backup');
        await run(100); // the toast leaves with the next frame of events
        if (!first.msgs.some((x) => JSON.stringify(x).includes('toast.room_restored'))) bad('restart: no "restored" toast');
      } else if (want >= 0) {
        if (opened !== want) bad(`restart: world at tick ${opened}, stored ${want}`);
        if (want < savedTick) bad(`restart: rolled back past the last finished save (${want} < ${savedTick})`);
      }
      if (wasTorn) torn++;
      if (sim.restoredFrom === null && opened === 0 && savedTick > 0) bad('restart: a fresh world replaced the saved one');
      savedTick = Math.min(savedTick, opened); // a restore may legitimately go back to the backup
    }
    check();
  }
  for (const sim of inside(hub).sims.values()) sim.dispose();
  return { violations, restarts, torn, restored, reconnects, tornMeta };
}

describe('VQ2-b hub crash chaos', () => {
  for (const seed of [5, 77]) {
    it(`seed ${seed}: 300 actions with crashes mid-autosave — rooms, members and worlds always come back`, async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const r = await chaos(seed, 300);
      warn.mockRestore();
      expect(r.violations).toEqual([]);
      expect(r.restarts).toBeGreaterThanOrEqual(5);
      expect(r.reconnects).toBeGreaterThan(15);
    }, 120_000);
  }
});

describe('VQ2-b hub roster guard (room-backup.ts loadMeta / saveMeta)', () => {
  async function family() {
    const store = crashStore();
    const clock = { t: 9_000_000 };
    let rs = 3;
    const random = (n: number) => Uint8Array.from({ length: n }, () => ((rs = (rs * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
    const hub = new Hub(store, { now: () => clock.t, random });
    await hub.init();
    const msgs: Msg[] = [];
    const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d) as Msg), close: () => {} });
    await h.message(JSON.stringify({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' }));
    const { token, playerId } = msgs.find((x) => x.t === 'welcome') as unknown as { token: string; playerId: string };
    await h.message(JSON.stringify({ t: 'createRoom', name: 'Family', mode: 'family' }));
    const code = (msgs.find((x) => x.t === 'room') as unknown as { room: { code: string } }).room.code;
    await hub.save();
    const rejoin = async () => {
      const hub2 = new Hub(store, { now: () => clock.t, random });
      await hub2.init();
      const m2: Msg[] = [];
      const h2 = hub2.accept({ send: (d) => m2.push(JSON.parse(d) as Msg), close: () => {} });
      await h2.message(JSON.stringify({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero', token }));
      for (const s of inside(hub2).sims.values()) s.dispose();
      return { welcome: m2.find((x) => x.t === 'welcome') as unknown as { playerId: string }, room: m2.find((x) => x.t === 'room') as unknown as { room: { code: string } } | undefined };
    };
    for (const s of inside(hub).sims.values()) s.dispose();
    return { store, code, playerId, rejoin };
  }

  it('every roster write also lands as meta:bak', async () => {
    const { store } = await family();
    expect(store.m.get('meta:bak')).toBe(store.m.get('meta'));
  });
  it('a torn roster opens its copy: same player id for the token, back in the room; the damaged bytes are kept', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { store, code, playerId, rejoin } = await family();
    const good = store.m.get('meta')!;
    store.m.set('meta', good.slice(0, Math.floor(good.length / 2)));
    const back = await rejoin();
    warn.mockRestore();
    expect(back.welcome.playerId).toBe(playerId);
    expect(back.room?.room.code).toBe(code);
    const kept = [...store.m.keys()].filter((k) => k.startsWith('metabad:'));
    expect(kept.length).toBe(1);
    expect(store.m.get(kept[0]!)).toBe(good.slice(0, Math.floor(good.length / 2)));
  });
  it('a damaged roster with no copy (a store from before VQ2-b) still keeps the damaged bytes for support', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { store, rejoin } = await family();
    store.m.delete('meta:bak');
    store.m.set('meta', '{"players":');
    await rejoin();
    warn.mockRestore();
    expect([...store.m.entries()].some(([k, v]) => k.startsWith('metabad:') && v === '{"players":')).toBe(true);
  });
  it('parseMeta refuses shapes the hub cannot use', () => {
    expect(parseMeta('{"players":{},"rooms":{}}')).toEqual({ players: {}, rooms: {} });
    expect(parseMeta('{}')).toEqual({ players: {}, rooms: {} });
    for (const bad of ['', '[]', 'null', '{"players":[]}', '{"rooms":5}', '{"players":']) expect(parseMeta(bad)).toBeNull();
    expect(parseMeta(undefined)).toBeNull();
  });
});
