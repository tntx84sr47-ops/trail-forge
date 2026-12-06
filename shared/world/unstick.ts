/**
 * WORLD W-A4: the hero is never stuck for more than ~2 s (owner playtest: "often stuck in textures / objects").
 *
 * Every member's move is watched over a sliding 2 s window. When the stick was held the whole time, the game wanted
 * ≥ 2 m of travel but the hero moved < 0.5 m from where the window started (and its path was < a third of the wanted
 * one), AND the hero stands embedded in something solid (a finished building's footprint, a tree trunk, a rock), it
 * is nudged to the nearest free spot (rings 0.75…8 m, the wanted direction first; dry, not a cliff away, in bounds).
 *
 * Pushing into a wall from a free spot is not "stuck" (sliding / turning away still works), so it never teleports
 * someone who walks into a house on purpose. Pure: positions in, a nudge out. Works with the hand collision
 * (shared/world/player-solids.ts) and with Jolt (?phys=1 / room phys): the sweep re-places its capsule after a nudge.
 */
import type { VillageState } from '../villages/types.ts';
import { PLAYER_BODY_R } from './player-solids.ts';
import { villageSolids } from './village-solids.ts';

export const UNSTICK_SEC = 2;
const WANT_M = 2;
const NET_MAX_M = 0.5;
const PATH_SHARE = 1 / 3;
const TREE_R = 0.32;
const ROCK_R = 0.75;
/** Embedded = deeper than this inside a footprint (the hand collision leaves the hero exactly on its edge). */
const EMBED_EPS = 0.05;
const RINGS = [0.75, 1.25, 2, 3, 4.5, 6, 8];
const ANGLES = 16;
const MAX_CLIMB = 1.6;

export interface UnstickCtx {
  villages: readonly Pick<VillageState, 'id' | 'buildings' | 'center' | 'radius'>[];
  resources: readonly { kind: string; x: number; z: number; hp: number }[];
  heightAt(x: number, z: number): number;
  /** Deep water at (x, z): never nudge into it. */
  wet(x: number, z: number): boolean;
  /** Play-area half size (the game clamps to ±half). */
  half: number;
}

interface Sample {
  t: number;
  x: number;
  z: number;
  want: number;
  path: number;
}

interface Watch {
  /** Running clock and totals since the stick was last released. */
  t: number;
  want: number;
  path: number;
  lx: number;
  lz: number;
  /** Samples of the last UNSTICK_SEC (oldest first). */
  hist: Sample[];
  serial: number;
}

type Body = {
  position: { x: number; y: number; z: number };
  velocity?: { x: number; z: number };
  crouching?: boolean;
  swimming?: boolean;
};

const watches = new WeakMap<object, Watch>();

/** How many times this body has been nudged (the Jolt sweep re-places its capsule when it changes). */
export function nudgeSerial(p: object): number {
  return watches.get(p)?.serial ?? 0;
}

/** True when (x, z) is inside something solid deeper than EMBED_EPS (body radius included). */
export function embedded(ctx: UnstickCtx, x: number, z: number): boolean {
  for (const v of ctx.villages) {
    if (Math.hypot(x - v.center.x, z - v.center.z) > v.radius + 12) continue;
    for (const c of villageSolids(v).list) if (Math.hypot(x - c.x, z - c.z) < c.r + PLAYER_BODY_R - EMBED_EPS) return true;
  }
  for (const r of ctx.resources) {
    if (r.hp <= 0) continue;
    const rr = r.kind === 'tree' ? TREE_R : r.kind === 'stone' ? ROCK_R : 0;
    if (!rr) continue;
    const dx = x - r.x;
    const dz = z - r.z;
    const lim = rr + PLAYER_BODY_R - EMBED_EPS;
    if (dx * dx + dz * dz < lim * lim) return true;
  }
  return false;
}

/** Nearest free, dry, walkable spot around (x, z), the wanted direction (dirYaw = atan2(dx, dz)) first; null if none. */
export function freeSpot(ctx: UnstickCtx, x: number, z: number, dirYaw = 0): { x: number; z: number } | null {
  const g0 = ctx.heightAt(x, z);
  for (const r of RINGS) {
    const order = [...Array(ANGLES).keys()].sort((a, b) => Math.min(a, ANGLES - a) - Math.min(b, ANGLES - b));
    for (const k of order) {
      const a = dirYaw + (k * Math.PI * 2) / ANGLES;
      const nx = x + Math.sin(a) * r;
      const nz = z + Math.cos(a) * r;
      if (Math.abs(nx) > ctx.half - 1 || Math.abs(nz) > ctx.half - 1) continue;
      if (Math.abs(ctx.heightAt(nx, nz) - g0) > MAX_CLIMB) continue;
      if (ctx.wet(nx, nz) || embedded(ctx, nx, nz)) continue;
      return { x: nx, z: nz };
    }
  }
  return null;
}

/**
 * Call once per member step, after the game moved the body (and pushed it out of buildings).
 * `wantM` = metres the input asked for this step (0 when the stick is released). Returns true when it nudged.
 */
export function unstickTick(p: Body, wantM: number, dt: number, ctx: UnstickCtx): boolean {
  const pos = p.position;
  let w = watches.get(p);
  if (!w) {
    w = { t: 0, want: 0, path: 0, lx: pos.x, lz: pos.z, hist: [], serial: 0 };
    watches.set(p, w);
  }
  const step = Math.hypot(pos.x - w.lx, pos.z - w.lz);
  w.lx = pos.x;
  w.lz = pos.z;
  // released stick, swimming, or a jump (travel / respawn): start watching afresh from here
  if (!(wantM > 0) || !(dt > 0) || p.swimming || step > 4) {
    w.t = w.want = w.path = 0;
    w.hist.length = 0;
    return false;
  }
  if (!w.hist.length) w.hist.push({ t: 0, x: pos.x, z: pos.z, want: 0, path: 0 });
  w.t += dt;
  w.want += wantM;
  w.path += step;
  w.hist.push({ t: w.t, x: pos.x, z: pos.z, want: w.want, path: w.path });
  // the oldest sample that is still at least UNSTICK_SEC old is the window start
  while (w.hist.length > 2 && w.t - w.hist[1]!.t >= UNSTICK_SEC) w.hist.shift();
  const o = w.hist[0]!;
  if (w.t - o.t < UNSTICK_SEC) return false;
  const want = w.want - o.want;
  const path = w.path - o.path;
  const net = Math.hypot(pos.x - o.x, pos.z - o.z);
  if (!(want >= WANT_M && net < NET_MAX_M && path < want * PATH_SHARE)) return false;
  if (!embedded(ctx, pos.x, pos.z)) return false; // pushing a wall from a free spot: not stuck
  const v = p.velocity;
  const dirYaw = v && Math.hypot(v.x, v.z) > 0.01 ? Math.atan2(v.x, v.z) : 0;
  const s = freeSpot(ctx, pos.x, pos.z, dirYaw);
  if (!s) return false;
  const foot = p.crouching ? 0.7 : 1.0;
  pos.x = s.x;
  pos.z = s.z;
  pos.y = ctx.heightAt(s.x, s.z) + foot;
  w.lx = s.x;
  w.lz = s.z;
  w.t = w.want = w.path = 0;
  w.hist.length = 0;
  w.serial++;
  return true;
}
