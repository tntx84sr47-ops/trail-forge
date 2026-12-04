/* B1 K4 — a headless party that clears a dungeon on the authoritative RoomSim (also used by scripts/run-dungeons.mjs).
   Members walk with real `move`/`look` commands (a `place` only if terrain blocks them for 4 s). Family: a net is
   "thrown" by putting a net projectile on the target — the game's own projectile step lands it (same code path as a
   fired net). Hardcore: real `strike` commands. Bosses use the peaceful solutions from tests/b1-boss-mechanics. */
import { RoomSim } from '../server/world/room-sim.ts';
import { DUNGEON_DEFS, dungeonRecords, doorAt, roomAt, stationAt } from '../shared/combat/dungeons.ts';
import { spaceProvider, type DungeonSpace } from '../shared/combat/space-provider.ts';
import { MECHANICS, type BossState } from '../shared/combat/bosses.ts';

export interface ClearResult {
  id: string;
  cleared: boolean;
  seconds: number;
  rooms: string[];
  signals: string[];
  maxMobs: number;
}

const STEP = 0.25;
type XZ = { x: number; z: number };

export function makeRoom(opts: { seed: number; hardcore?: boolean; members?: number; profileKid?: boolean; record?: boolean }) {
  const r = new RoomSim({ seed: opts.seed, hardcore: !!opts.hardcore, record: !!opts.record });
  const ids = ['ann', 'kid', 'max'].slice(0, opts.members ?? 2);
  ids.forEach((id, k) => r.join(id, { profile: k === 1 && opts.profileKid !== false && !opts.hardcore ? 'child' : 'adult', char: k === 1 && !opts.hardcore ? 'jacqueline' : 'hero' }));
  // A recorded room is replayed from its log only: no direct state edits there (the room options set the mode).
  if (!opts.record) {
    r.game.state.timeOfDay = 0.5;
    r.game.state.familyMode = !opts.hardcore;
    r.game.state.parental.hardcoreUnlocked = !r.game.state.familyMode; // K7: Hardcore = Family off + unlock
  }
  return { r, ids };
}

const posOf = (r: RoomSim, id: string) => r.game.playerView(id)!.player.position;

/** Run the room until `id` dungeon is cleared (or `maxSec` simulated seconds). */
/** Runs a whole dungeon synchronously (short runs). */
export function clearDungeon(r: RoomSim, ids: string[], id: string, maxSec = 420, atDoor = false): ClearResult {
  const g = clearSteps(r, ids, id, maxSec, atDoor);
  let n = g.next();
  while (!n.done) n = g.next();
  return n.value;
}
/** Same run, but lets the event loop breathe every 200 steps: long runs otherwise starve vitest's worker RPC on CI
 *  ('Timeout calling "onTaskUpdate"'; setImmediate lets the reply in, setTimeout(0) does not). */
export async function clearDungeonAsync(r: RoomSim, ids: string[], id: string, maxSec = 420, atDoor = false): Promise<ClearResult> {
  const g = clearSteps(r, ids, id, maxSec, atDoor);
  let n = g.next();
  while (!n.done) {
    await new Promise((res) => setImmediate(res));
    n = g.next();
  }
  return n.value;
}
function* clearSteps(r: RoomSim, ids: string[], id: string, maxSec: number, atDoor: boolean): Generator<void, ClearResult> {
  const st = r.game.state;
  const d = spaceProvider().dungeons(st).find((x) => x.id === id) as DungeonSpace;
  if (atDoor) ids.forEach((pid, k) => r.place(pid, doorAt(d).x + k, doorAt(d).z + 8, 0));
  const def = DUNGEON_DEFS[id]!;
  const rooms: string[] = [];
  const signals: string[] = [];
  const stuck: Record<string, { t: number; d: number }> = {};
  let maxMobs = 0;
  const wins0 = dungeonRecords(st)[id]?.wins ?? 0;
  const walk = (pid: string, to: XZ, stop = 0.8) => {
    const me = posOf(r, pid);
    const dist = Math.hypot(to.x - me.x, to.z - me.z);
    const yaw = Math.atan2(to.x - me.x, to.z - me.z);
    r.command(pid, { type: 'look', yaw, pitch: -0.1 });
    if (dist <= stop) {
      r.command(pid, { type: 'move', x: 0, z: 0 });
      return true;
    }
    r.command(pid, { type: 'move', x: (to.x - me.x) / dist, z: (to.z - me.z) / dist });
    const s = (stuck[pid] ??= { t: 0, d: dist });
    if (dist < s.d - 0.5) Object.assign(s, { t: 0, d: dist });
    else if ((s.t += STEP) > 4) {
      r.place(pid, to.x, to.z, yaw);
      Object.assign(s, { t: 0, d: 0 });
    }
    return false;
  };
  const net = (target: { x: number; y: number; z: number }, h = 0.6) =>
    st.projectiles.push({ id: `bot${st.projectiles.length}_${st.tickNo}`, kind: 'net', x: target.x, y: target.y + h, z: target.z, vx: 0, vy: 0, vz: 0, life: 0.3 });
  let t = 0;
  let netT = 0;
  let iter = 0;
  for (; t < maxSec; t += STEP) {
    if (++iter % 200 === 0) yield;
    const rec = dungeonRecords(st)[id];
    if ((rec?.wins ?? 0) > wins0) break;
    const c = st.combat;
    maxMobs = Math.max(maxMobs, c?.mobs.length ?? 0);
    netT += STEP;
    if (!rec?.run) {
      ids.forEach((pid) => walk(pid, doorAt(d), 1.5));
    } else {
      const room = def.rooms[rec.room]!;
      const label = `${rec.room}:${room.kind}`;
      if (rooms[rooms.length - 1] !== label) rooms.push(label);
      const at = roomAt(d, room);
      if (room.kind === 'wave' || room.kind === 'mini') {
        const live = (c?.mobs ?? []).filter((m) => rec.live.includes(m.uid) && m.mode !== 'calmed' && m.mode !== 'dissolve');
        ids.forEach((pid, k) => {
          const m = live[k % Math.max(1, live.length)];
          if (!m) return void walk(pid, at, 2);
          walk(pid, m, 2);
          if (st.familyMode) {
            if (netT >= 0.75 && Math.hypot(posOf(r, pid).x - m.x, posOf(r, pid).z - m.z) < 8) net(m);
          } else r.command(pid, { type: 'strike' });
        });
      } else if (room.kind === 'puzzle' || room.kind === 'rescue') {
        const n = room.n ?? 1;
        ids.forEach((pid, k) => {
          // each member takes the first unlit station from its own end of the ring
          const order = Array.from({ length: n }, (_, i) => (k % 2 ? n - 1 - i : i));
          const i = order.find((j) => (rec.st[j] ?? 0) < 1);
          walk(pid, i === undefined ? at : stationAt(d, room, i), 0.6);
        });
      } else {
        const b = (c?.bosses ?? []).find((x) => x.id === d.boss) as BossState | undefined;
        if (!b) ids.forEach((pid) => walk(pid, at, 6));
        else bossStep(r, ids, b, walk, net, netT >= 0.75);
      }
    }
    if (netT >= 0.75) netT = 0;
    r.advance(STEP);
    for (const e of r.takeEvents().world) if (e.type === 'fx' && e.name.startsWith(`dungeon:${id}:`)) signals.push(e.name);
  }
  const cleared = (dungeonRecords(st)[id]?.wins ?? 0) > wins0;
  return { id, cleared, seconds: t, rooms, signals, maxMobs };
}

type Walk = (pid: string, to: XZ, stop?: number) => boolean;
type Net = (target: { x: number; y: number; z: number }, h?: number) => void;

/** One step of a boss fight. Family: member 0 works the boss's stations (lanterns, shells, pools…), the others stay
 *  close (light / offers need someone within 4–6 m) and nets fly where tools work. Hardcore: strikes. */
function bossStep(r: RoomSim, ids: string[], b: BossState, walk: Walk, net: Net, netNow: boolean): void {
  const st = r.game.state;
  if (b.mode === 'calmed' || b.mode === 'defeated') return;
  if (!st.familyMode) {
    ids.forEach((pid, k) => {
      walk(pid, { x: b.x - 2 + k * 0.3, z: b.z + (k - 0.5) }, 0.6);
      r.command(pid, { type: 'strike' });
    });
    return;
  }
  const todo = (MECHANICS[b.id]?.stations?.(b) ?? []).find((s) => !s.on);
  ids.forEach((pid, k) => {
    if (k === 0 && todo) walk(pid, todo, 0.5);
    else walk(pid, { x: b.x + 2.5 * Math.cos(k), z: b.z + 2.5 * Math.sin(k) }, 0.8);
  });
  if (netNow && b.mode !== 'phase') net(b, 1);
}
