/**
 * WORLD W63 (S-c6f903c): a flat diving stone on the bank of the swimming hole (W56 pool).
 *
 * A flat-topped rock ledge reaching from the bank out over the shallow rim to the edge of the deep water, so a child
 * steps (or jumps) off its lip straight into swimming depth. It is NOT a terrain edit (the ground, and anything built
 * on the bank, stays exactly as it was): like a bridge deck it is a walkable top that water.ts stands the player on.
 * Placed from the model alone (same spot on every seed): across the river from the pool centre, on the side whose dry
 * bank is nearer (ties: the right bank of the flow).
 * Pure and deterministic; no RNG.
 */
import type { World2Model } from './model.ts';

export const DIVING_STONE = {
  /** Width of the slab across the jump direction (m). */
  wid: 1.8,
  /** How far the slab reaches into the dry bank past the water's edge (m). */
  intoBank: 1.4,
  /** Top height over the river surface (m): a small step down to the water. */
  lift: 0.5,
  /** Search step and reach from the pool centre (m). */
  step: 0.25,
  reach: 20,
  /** Water deeper than this counts as swim water for the lip (BALANCE.swim.swimDepth). */
  swimDepth: 1.3,
} as const;

export interface DivingStone {
  /** Slab centre. */
  x: number;
  z: number;
  /** Walkable top height. */
  y: number;
  /** Unit direction from the bank towards the water (the way you jump). */
  dx: number;
  dz: number;
  /** Length along (dx, dz) and width across. */
  len: number;
  wid: number;
  /** The lip: the slab's water end, right over the deep water. */
  lipX: number;
  lipZ: number;
  /** Riverbed height under the lip (the rock reaches down to it). */
  bedY: number;
}

const cache = new WeakMap<World2Model, DivingStone | null>();

/** The diving stone of this world, or null when there is no pool (or no dry bank within reach). */
export function divingStone(w: World2Model | undefined | null): DivingStone | null {
  if (!w) return null;
  if (cache.has(w)) return cache.get(w)!;
  const s = place(w);
  cache.set(w, s);
  return s;
}

function place(w: World2Model): DivingStone | null {
  const pool = w.pool;
  if (!pool) return null;
  const river = w.rivers.find((r) => r.id === pool.river);
  if (!river || river.pts.length < 2) return null;
  // flow at the pool: the river course around its nearest point
  let bi = 0;
  let bd = Infinity;
  river.pts.forEach((p, i) => {
    const d = Math.hypot(p.x - pool.x, p.z - pool.z);
    if (d < bd) [bi, bd] = [i, d];
  });
  const a = river.pts[Math.max(0, bi - 1)]!;
  const b = river.pts[Math.min(river.pts.length - 1, bi + 1)]!;
  const fl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const ux = (b.x - a.x) / fl;
  const uz = (b.z - a.z) / fl;
  const S = DIVING_STONE;
  const depthAt = (x: number, z: number): number => w.riverAt(x, z)?.depth ?? 0;
  let best: { side: number; lip: number; edge: number } | null = null;
  for (const side of [1, -1]) {
    const nx = uz * side;
    const nz = -ux * side;
    let lip = -1;
    let edge = -1;
    for (let t = 0; t <= S.reach; t += S.step) {
      const d = depthAt(pool.x + nx * t, pool.z + nz * t);
      if (lip < 0 && d <= S.swimDepth) lip = Math.max(0, t - S.step); // last swim-deep point
      if (d <= 0.05) {
        edge = t;
        break;
      }
    }
    if (lip < 0 || edge < 0) continue;
    if (!best || edge < best.edge) best = { side, lip, edge };
  }
  if (!best) return null;
  const dx = -uz * best.side; // bank → water
  const dz = ux * best.side;
  const back = best.edge + S.intoBank; // distance of the bank end from the pool centre
  const len = back - best.lip;
  const mid = (back + best.lip) / 2;
  const lipX = pool.x - dx * best.lip;
  const lipZ = pool.z - dz * best.lip;
  const surface = w.riverAt(pool.x, pool.z)?.surface ?? w.heightAt(pool.x, pool.z);
  return {
    x: pool.x - dx * mid,
    z: pool.z - dz * mid,
    y: surface + S.lift,
    dx,
    dz,
    len,
    wid: S.wid,
    lipX,
    lipZ,
    bedY: w.heightAt(lipX, lipZ),
  };
}

/** The stone whose top rectangle contains (x, z), if any. */
export function onDivingStone(s: DivingStone | null, x: number, z: number): boolean {
  if (!s) return false;
  const rx = x - s.x;
  const rz = z - s.z;
  const along = rx * s.dx + rz * s.dz;
  const across = rx * s.dz - rz * s.dx;
  return Math.abs(along) <= s.len / 2 && Math.abs(across) <= s.wid / 2;
}

/**
 * W64 (S-7ee2a24): the child map's «Go swimming» walks to the bank right behind the stone, `behind` m back from its bank
 * end: the walk planner keeps a margin off the river (shared/world/path.ts), so the stone top itself is not a walk goal;
 * from there the child steps forward onto the stone.
 */
export const SWIM_WALK = { behind: 3, near: 20 } as const;

/** Where the «Go swimming» walk ends, or null when this world has no stone. */
export function swimWalkTarget(w: World2Model | undefined | null): { x: number; z: number } | null {
  const s = divingStone(w);
  if (!s) return null;
  const back = s.len / 2 + SWIM_WALK.behind;
  return { x: s.x - s.dx * back, z: s.z - s.dz * back };
}

/** Show the button: a child, a stone in this world, and not already at the pool (within SWIM_WALK.near m). */
export function showSwimButton(childMode: boolean | undefined, to: { x: number; z: number } | null, px: number, pz: number): boolean {
  return !!childMode && !!to && Math.hypot(to.x - px, to.z - pz) > SWIM_WALK.near;
}

/** W69 (S-797429b): how close to the «Go swimming» target a finished walk counts as «arrived at the stone» (m). */
export const SWIM_ARRIVE_R = 2.5;

/**
 * The yaw that faces along the stone to the water (player yaw: forward = (sin, cos)), when (px, pz) is at the «Go
 * swimming» target; null elsewhere or without a stone.
 */
export function faceWaterYaw(w: World2Model | undefined | null, px: number, pz: number): number | null {
  const s = divingStone(w);
  const to = swimWalkTarget(w);
  if (!s || !to || Math.hypot(px - to.x, pz - to.z) > SWIM_ARRIVE_R) return null;
  return Math.atan2(s.dx, s.dz);
}
