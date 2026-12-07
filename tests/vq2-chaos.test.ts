/**
 * LIVEOPS VQ2 (COMBAT) — multiplayer chaos soak on the room server (server/world/room-sim.ts).
 * A seeded storm of joins, leaves, rejoins, moves, swings, shots, teleports into creatures, ground piles at members' feet
 * and server restarts (save → new room from that save). After every action the room must hold:
 *  - no NaN / Infinity in any member's position or vitals; hp within [0, maxHp];
 *  - an offline member never loses hp (offline characters are invulnerable);
 *  - exactly one host; the online count matches who joined and left;
 *  - shared/invariants.ts holds (no duplicated unique items, no bad stacks / coins);
 *  - a ground pile at two members' feet is taken once (its stones end up in one bag);
 *  - a restart loads the save into the same world (same hash, save → load → save byte for byte);
 *  - the recorded log replays bit-identically (K2 replay).
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { checkInvariants } from '../shared/invariants.ts';
import type { GameCommand, GameState } from '../shared/types.ts';

type Who = { id: string; profile: 'adult' | 'child'; char: 'hero' | 'jacqueline' };
const CREW: Who[] = [
  { id: 'ann', profile: 'adult', char: 'hero' },
  { id: 'bob', profile: 'adult', char: 'hero' },
  { id: 'max', profile: 'child', char: 'jacqueline' },
];

/** mulberry32: a small seeded PRNG so a failure replays from its seed. */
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

const slice = (s: GameState, id: string) => (id === s.activeId ? (s as unknown as GameState['slices'][string]) : s.slices[id]);
const posOf = (s: GameState, id: string) => slice(s, id)?.player.position;
const hpOf = (s: GameState, id: string) => slice(s, id)?.vitals.hp ?? NaN;
const stonesOf = (s: GameState, id: string) =>
  (slice(s, id)?.inventory ?? []).filter((r) => r.id === 'stone' && r.uid === undefined).reduce((a, r) => a + r.qty, 0);

interface Soak {
  violations: string[];
  actions: number;
  restarts: number;
  /** Sleepers left beside a creature. */
  exposed: number;
  piles: number;
  ticks: number;
  replay: { ok: boolean; checked: number };
}

function soak(seed: number, hardcore: boolean, steps: number): Soak {
  const R = rng(seed);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(R() * xs.length)]!;
  const violations: string[] = [];
  const bad = (msg: string) => {
    if (violations.length < 12) violations.push(`#${act} ${msg}`);
  };
  let room = new RoomSim({ seed, hardcore, record: true });
  /** One entry per room life: its log and what the test put in by hand (piles, creatures: not logged, replayed through `tamper`). */
  type Put = (st: GameState) => void;
  const logs: { log: NonNullable<RoomSim['log']>; puts: Map<number, Put[]> }[] = [];
  let lifePuts = new Map<number, Put[]>();
  /** Change the world by hand right before the next step batch, and remember it for the replay. */
  const put = (fn: Put) => {
    const st = room.game.state;
    const at = lifePuts.get(st.tickNo) ?? [];
    at.push(fn);
    lifePuts.set(st.tickNo, at);
    fn(st);
  };
  const online = new Set<string>();
  /** hp when a member went offline (must not drop until they come back). */
  const sleepHp = new Map<string, number>();
  let act = 0;
  let restarts = 0;
  let piles = 0;
  let exposed = 0;
  let ticks = 0;

  const check = () => {
    const s = room.game.state;
    const ids = Object.keys(s.players);
    if (ids.filter((id) => s.players[id]!.host).length !== 1 && ids.length > 0) bad(`hosts: ${ids.filter((id) => s.players[id]!.host)}`);
    for (const id of online) if (!room.isOnline(id)) bad(`${id} should be online`);
    if (room.onlineCount() !== online.size) bad(`online ${room.onlineCount()} ≠ ${online.size}`);
    for (const id of ids) {
      const p = posOf(s, id);
      const v = slice(s, id)?.vitals;
      if (!p || !v) {
        bad(`${id} has no slice`);
        continue;
      }
      if (![p.x, p.y, p.z].every(Number.isFinite)) bad(`${id} pos ${p.x},${p.y},${p.z}`);
      for (const k of ['hp', 'maxHp', 'stamina', 'hunger', 'thirst', 'warmth'] as const) if (!Number.isFinite(v[k])) bad(`${id} ${k}=${v[k]}`);
      if (v.hp < 0 || v.hp > v.maxHp + 1e-6) bad(`${id} hp ${v.hp}/${v.maxHp}`);
      const was = sleepHp.get(id);
      if (was !== undefined && !s.players[id]!.online && v.hp < was - 1e-9) bad(`offline ${id} lost hp ${was} → ${v.hp}`);
    }
    for (const i of checkInvariants(s)) bad(`invariant ${i.kind} ${i.where} ${i.detail}`);
  };

  const join = (w: Who) => {
    if (room.join(w.id, { profile: w.profile, char: w.char })) {
      online.add(w.id);
      sleepHp.delete(w.id);
    } else if (!(hardcore && w.profile === 'child')) bad(`${w.id} could not join`);
  };

  join(CREW[0]!);
  for (act = 1; act <= steps; act++) {
    const s = room.game.state;
    const r = R();
    const here = [...online];
    if (r < 0.06 || here.length === 0) {
      join(pick(CREW)); // a join or a rejoin (an online member's join is a reconnect)
    } else if (r < 0.11) {
      const id = pick(here);
      sleepHp.set(id, hpOf(s, id));
      room.leave(id);
      online.delete(id);
    } else if (r < 0.15 && here.length >= 2) {
      // a member falls asleep (disconnects) right beside a creature while someone else keeps playing: no hp lost
      const id = pick(here);
      const p = { ...posOf(s, id)! }; // a copy: the replay must see where they stood, not where they stand now
      {
        sleepHp.set(id, hpOf(s, id));
        room.leave(id);
        online.delete(id);
        // a provoked wolf a metre away (provoked: it does not shy away by day)
        const uid = `vq2w_${act}`;
        const y = room.game.heightAt(p.x + 1, p.z);
        put((st) => {
          const c = st.combat as unknown as { mobs: object[] };
          c.mobs.push({ uid, id: 'touched_wolf', x: p.x + 1, y, z: p.z, yaw: -Math.PI / 2, mode: 'idle', t: 0, bar: 30, barMax: 40, home: { x: p.x + 1, z: p.z } });
        });
        for (let k = 0; k < 6; k++) {
          ticks += room.advance(0.5);
          check();
        }
        exposed++;
      }
    } else if (r < 0.17) {
      // a creature right next to someone (fights, flee, calm — whatever the mode does)
      const id = pick(here);
      const m = (s.combat?.mobs ?? []).find((x) => x.mode !== 'dissolve');
      if (m) room.place(id, m.x + 1.5, m.z + 1);
    } else if (r < 0.2 && here.length >= 1) {
      // a ground pile at the feet of one or two members: taken once
      const id = pick(here);
      const other = here.find((x) => x !== id);
      const p = { ...posOf(s, id)! }; // a copy: the replay must see where they stood, not where they stand now
      if (other) room.place(other, p.x, p.z);
      // stones in every bag + stones lying on the ground (drop physics merges nearby piles, so the pile's id may go)
      const stones = (st: GameState) =>
        Object.keys(st.players).reduce((n, x) => n + stonesOf(st, x), 0) +
        (st.drops ?? []).filter((d) => d.item === 'stone' && !d.row).reduce((n, d) => n + d.qty, 0);
      const uid = `vq2_${act}`;
      put((st) => void (st.drops ??= []).push({ id: uid, item: 'stone', qty: 3, x: p.x, y: p.y, z: p.z, t: 1 } as never));
      const before = stones(s);
      ticks += room.advance(0.5);
      const s2 = room.game.state;
      const after = stones(s2);
      if (!(s2.drops ?? []).some((d) => (d as { id: string }).id === uid)) piles++;
      // no command runs in this half second: nothing spends a stone, and a pile taken by two members would add 3 more
      if (after < before) bad(`stones lost: ${before} → ${after}`);
      if (after >= before + 3) bad(`pile ${uid} taken twice: ${before} → ${after}`);
    } else if (r < 0.22) {
      // server restart: the room is rebuilt from its save (the hub's autosave path)
      const saved = room.save();
      const hash = room.game.stateHash();
      if (room.log) logs.push({ log: room.log, puts: lifePuts });
      lifePuts = new Map();
      const back = new RoomSim({ seed, hardcore, save: saved, record: true });
      if (back.loadFailed) bad('restart: save did not load');
      if (back.game.stateHash() !== hash) bad('restart: world hash changed');
      if (back.save() !== saved) bad('restart: save → load → save differs');
      room.dispose();
      room = back;
      restarts++;
      // after a restart nobody is connected until they rejoin (the hub keeps no sockets across a restart)
      for (const id of [...online]) {
        sleepHp.set(id, hpOf(room.game.state, id));
        room.leave(id);
        online.delete(id);
      }
    } else if (r < 0.75) {
      const id = pick(here);
      const cmd: GameCommand = pick<() => GameCommand>([
        () => ({ type: 'move', x: R() * 2 - 1, z: R() * 2 - 1, sprint: R() < 0.3 }),
        () => ({ type: 'move', x: 0, z: 0 }),
        () => ({ type: 'look', yaw: R() * Math.PI * 2, pitch: R() * 0.6 - 0.3 }),
        () => ({ type: 'hotbar', slot: Math.floor(R() * 8) }),
        () => ({ type: 'aim', on: R() < 0.7 }),
        () => ({ type: 'fire' }) as GameCommand,
        () => ({ type: 'strike' }) as GameCommand,
        () => ({ type: 'jump' }) as GameCommand,
      ])();
      room.command(id, cmd);
    } else {
      ticks += room.advance(0.05 + R() * 0.45);
    }
    check();
  }
  if (room.log) logs.push({ log: room.log, puts: lifePuts });
  // K2: every recorded stretch (one per room life) replays bit-identically
  let checked = 0;
  let ok = true;
  for (const { log, puts } of logs) {
    const done = new Set<number>();
    const rep = RoomSim.replay(log, (sim) => {
      const t = sim.game.state.tickNo;
      if (done.has(t)) return;
      done.add(t);
      for (const fn of puts.get(t) ?? []) fn(sim.game.state);
    });
    checked += rep.checked;
    if (!rep.ok) {
      ok = false;
      bad(`replay diverged at tick ${rep.firstBad}`);
    }
  }
  room.dispose();
  return { violations, actions: steps, restarts, exposed, piles, ticks, replay: { ok, checked } };
}

describe('VQ2 multiplayer chaos soak (room server)', () => {
  for (const [name, hardcore, seed] of [
    ['Family', false, 7],
    ['Family', false, 1234],
    ['Hardcore', true, 99],
  ] as const) {
    it(`${name} room, seed ${seed}: 700 random joins / leaves / commands / restarts keep every invariant`, () => {
      const r = soak(seed, hardcore, 700);
      expect(r.violations).toEqual([]);
      expect(r.restarts).toBeGreaterThan(3);
      expect(r.piles).toBeGreaterThan(3);
      expect(r.exposed).toBeGreaterThanOrEqual(3);
      expect(r.ticks).toBeGreaterThan(400);
      expect(r.replay.ok).toBe(true);
      expect(r.replay.checked).toBeGreaterThan(10);
      // the same seed is the same storm (a failure replays from its seed)
      expect(soak(seed, hardcore, 120)).toEqual(soak(seed, hardcore, 120));
    }, 120_000);
  }
});
