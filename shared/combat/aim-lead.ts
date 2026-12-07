/**
 * COMBAT K2 (queue 2026-12-07, owner: "run after the target and shoot") — a gentle lead for a stone or an arrow shot on
 * touch at a moving creature. K1 measured why it is needed: a stone is in the air ~0.35 s at 12 m and a creature walking
 * 2 m/s moves 0.7 m, more than the 0.6 m hit zone, so even a perfect thumb hit only ~45 % (docs/combat/RANGED-1.md §11).
 *
 * - The rules turn the launch velocity sideways toward where the target (state.aimTargetId: an animal, a mob or a boss)
 *   will be when the shot arrives, by at most LEAD_MAX (1.5°). Horizontal only: creatures walk on the ground.
 * - Touch only: the client marks the fire command (`lead: 1`) when the finger let it go; the PC mouse never sends it.
 * - The target's velocity comes from `trackMotion`, called once per tick (end of tickMobs): positions of the previous
 *   tick, eased (half old, half new). Plain module memory (WeakMap per creature object), nothing saved or sent: a room
 *   life and its replay start it empty alike, so the K2 replay stays bit-identical.
 */
import type { GameState } from '../types.ts';

/** Largest lead correction (rad): 1.5°. At 12 m that is 0.31 m, about half the hit zone. */
export const LEAD_MAX = (1.5 * Math.PI) / 180;

interface Motion {
  x: number;
  z: number;
  vx: number;
  vz: number;
  tick: number;
}
const motion = new WeakMap<object, Motion>();

type Mover = { x: number; z: number };

function track(o: Mover, dt: number, tick: number): void {
  const m = motion.get(o);
  if (!m) {
    motion.set(o, { x: o.x, z: o.z, vx: 0, vz: 0, tick });
    return;
  }
  if (m.tick === tick || dt <= 0) return;
  const vx = (o.x - m.x) / dt;
  const vz = (o.z - m.z) / dt;
  // a teleport (spawn, respawn, a jump of > 15 m/s) is not motion
  const fast = Math.hypot(vx, vz) > 15;
  m.vx = fast ? 0 : m.vx * 0.5 + vx * 0.5;
  m.vz = fast ? 0 : m.vz * 0.5 + vz * 0.5;
  m.x = o.x;
  m.z = o.z;
  m.tick = tick;
}

/** Once per tick: remember where every animal, creature and boss is, to know how fast it walks. */
export function trackMotion(state: GameState, dt: number): void {
  const tick = state.tickNo ?? 0;
  for (const a of state.animals) if (!a.dead) track(a, dt, tick);
  for (const m of state.combat?.mobs ?? []) track(m, dt, tick);
  for (const b of state.combat?.bosses ?? []) track(b, dt, tick);
}

/** Where the aimed-at target is and how fast it moves (m/s), or null. */
export function targetMotion(state: GameState, id: string | null | undefined): { x: number; z: number; vx: number; vz: number } | null {
  if (!id) return null;
  let o: Mover | undefined;
  if (id.startsWith('mob:')) o = state.combat?.mobs.find((m) => m.uid === id.slice(4));
  else if (id.startsWith('boss:')) o = state.combat?.bosses?.find((b) => b.uid === id.slice(5));
  else o = state.animals.find((a) => a.id === id && !a.dead);
  if (!o) return null;
  const m = motion.get(o);
  return { x: o.x, z: o.z, vx: m?.vx ?? 0, vz: m?.vz ?? 0 };
}

/**
 * Turns the shot `sf` (launch point + velocity) sideways toward the target's spot after the flight, capped at
 * LEAD_MAX. Returns the angle applied (rad, signed; 0 when there is no moving target).
 */
export function applyLead(state: GameState, sf: { x: number; z: number; vx: number; vz: number }): number {
  const t = targetMotion(state, state.aimTargetId);
  if (!t || Math.hypot(t.vx, t.vz) < 0.3) return 0;
  const hs = Math.hypot(sf.vx, sf.vz);
  if (hs < 1) return 0;
  // flight time to the target's distance, then once more to where it will be (two steps are plenty at these speeds)
  let T = Math.hypot(t.x - sf.x, t.z - sf.z) / hs;
  T = Math.hypot(t.x + t.vx * T - sf.x, t.z + t.vz * T - sf.z) / hs;
  const now = Math.atan2(t.x - sf.x, t.z - sf.z);
  const then = Math.atan2(t.x + t.vx * T - sf.x, t.z + t.vz * T - sf.z);
  let a = then - now;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  a = Math.max(-LEAD_MAX, Math.min(LEAD_MAX, a));
  // rotate the horizontal velocity by a (yaw convention: x = sin, z = cos)
  const c = Math.cos(a);
  const s = Math.sin(a);
  const vx = sf.vx * c + sf.vz * s;
  const vz = -sf.vx * s + sf.vz * c;
  sf.vx = vx;
  sf.vz = vz;
  return a;
}
