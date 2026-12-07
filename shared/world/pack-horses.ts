/**
 * W5b — some road travellers (shared/world/travellers.ts) lead a pack horse. The horse walks the traveller's own path a
 * few metres behind — by distance walked, not by time, so it waits behind while they drink or sit, and never jumps.
 * During the long rest in a village it is led to that village's hitching rail (WQ3 H7), stands tied there and is led
 * back before they set off. A pure function of the plan and the clock, like the travellers (every client agrees,
 * nothing saved). Numbers are proposals.
 */
import type { TravellerPlan } from './travellers.ts';

export const PACK = {
  /** Distance behind the traveller along the path (m). */
  lag: 3,
  /** Led to the rail / back over this long at the start / end of the village rest (s). */
  tieWalk: 10,
  /** Only a rail this close to the rest spot is used (m). */
  railR: 30,
} as const;

export type PackClip = 'walk' | 'idle';

export interface PackPose {
  id: string;
  x: number;
  z: number;
  yaw: number;
  clip: PackClip;
  /** Standing tied at a village rail. */
  tied: boolean;
}

/** A tie spot at a rail: where the horse stands and the way it faces. */
export type TieSpot = { x: number; z: number; yaw: number };

/** Which travellers lead a pack horse: every other one that is not an elder (the plan list order is stable). */
export function hasPackHorse(p: TravellerPlan, index: number): boolean {
  return !p.elder && index % 2 === 0;
}

interface Walked {
  /** Distance walked at the start of each segment. */
  s0: number[];
  /** Length of each segment (0 for stops). */
  len: number[];
  total: number;
}

const walkedCache = new WeakMap<TravellerPlan, Walked>();

function walked(p: TravellerPlan): Walked {
  let w = walkedCache.get(p);
  if (w) return w;
  const s0: number[] = [], len: number[] = [];
  let acc = 0;
  for (const s of p.segs) {
    s0.push(acc);
    const l = s.clip === 'walk' ? Math.hypot(s.bx - s.ax, s.bz - s.az) : 0;
    len.push(l);
    acc += l;
  }
  w = { s0, len, total: acc };
  walkedCache.set(p, w);
  return w;
}

function segAt(p: TravellerPlan, u: number): number {
  let lo = 0, hi = p.segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (p.segs[mid]!.t0 <= u) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** The point at walked distance s along the plan's path (wrapping over the cycle; the path is a closed loop). */
function pointAt(p: TravellerPlan, s: number): { x: number; z: number; yaw: number } {
  const w = walked(p);
  const S = w.total || 1;
  const q = ((s % S) + S) % S;
  let lo = 0, hi = p.segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (w.s0[mid]! <= q) lo = mid;
    else hi = mid - 1;
  }
  // the last segment starting at or before q may be a stop (length 0): step back to the walk that covers q
  while (lo > 0 && w.len[lo] === 0) lo--;
  const g = p.segs[lo]!;
  const f = w.len[lo] ? Math.max(0, Math.min(1, (q - w.s0[lo]!) / w.len[lo]!)) : 0;
  return { x: g.ax + (g.bx - g.ax) * f, z: g.az + (g.bz - g.az) * f, yaw: Math.atan2(g.bx - g.ax, g.bz - g.az) };
}

/**
 * The pack horse of traveller plan `p` at world time t. `tieAt(villageId)` gives the rail spot of a village (or null):
 * during the rest there the horse stands tied at it.
 */
export function packHorseAt(p: TravellerPlan, t: number, tieAt?: (villageId: string) => TieSpot | null): PackPose {
  const u = (((t + p.phase) % p.cycle) + p.cycle) % p.cycle;
  const w = walked(p);
  const i = segAt(p, u);
  const g = p.segs[i]!;
  const f = g.dur ? Math.max(0, Math.min(1, (u - g.t0) / g.dur)) : 0;
  const s = w.s0[i]! + w.len[i]! * f;
  const back = pointAt(p, s - PACK.lag);
  const id = `${p.id}:horse`;
  if (g.clip === 'walk') return { id, ...back, clip: 'walk', tied: false };
  // stopped: wait behind, facing the traveller
  const face = Math.atan2(g.ax - back.x, g.az - back.z);
  const rest = g.at && (g.at === p.to || g.at === p.from) ? tieAt?.(g.at) : null;
  if (rest && Math.hypot(rest.x - back.x, rest.z - back.z) <= PACK.railR && g.dur > PACK.tieWalk * 2.5) {
    const k = u - g.t0;
    const go = Math.min(1, k / PACK.tieWalk, (g.dur - k) / PACK.tieWalk);
    const e = go * go * (3 - 2 * go); // ease in / out
    const x = back.x + (rest.x - back.x) * e, z = back.z + (rest.z - back.z) * e;
    if (go >= 1) return { id, x: rest.x, z: rest.z, yaw: rest.yaw, clip: 'idle', tied: true };
    const out = k < g.dur / 2;
    return { id, x, z, yaw: out ? Math.atan2(rest.x - back.x, rest.z - back.z) : Math.atan2(back.x - rest.x, back.z - rest.z), clip: 'walk', tied: false };
  }
  return { id, x: back.x, z: back.z, yaw: face, clip: 'idle', tied: false };
}
