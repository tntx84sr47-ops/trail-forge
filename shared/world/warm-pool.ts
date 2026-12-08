/**
 * WORLD W60 (S-6729546): the swimming hole (W56 pool) is warm water, and river swimming spends air by the river's own
 * surface.
 *
 * Why: the air step in create-game tests "head under water" against the LAKE level (waterLevel). The pool on the
 * lake_outflow river lies ~1.4 m below the lake surface, so a child floating on top of the pool counted as diving: the
 * breath bar ran down and after 20 s the Family rescue carried them out of the water. This step runs inside
 * applyWater2 (before the air step) and hands the air step a breath value that it turns into the right one:
 *  - river swim, head above the river surface → air comes back (regen), as on the lake;
 *  - river swim, head under the river surface → air goes down 1 s per s;
 *  - the warm pool in a gentle world (Family / Classic) → air stays full, so the breath bar never shows there.
 * The water in the hole is still: the river current fades to 0 towards its centre (poolCalm), so nobody drifts out.
 * Hardcore keeps the real air rules in the pool. The game has no summer/winter yet, so "warm" holds all year.
 * Pure and deterministic; no RNG.
 */
import type { RiverPool } from './rivers.ts';

/** Head height over the player's position y that create-game's air step tests (`p.position.y + 0.55 < waterLevel`). */
export const HEAD_OVER_Y = 0.55;

export interface PoolSwimmer {
  position: { x: number; y: number; z: number };
  swimming?: boolean;
}
export interface PoolAir {
  breath?: number;
  maxBreath?: number;
}

/** True inside the warm swimming hole (its round bowl). */
export function inWarmPool(pool: RiverPool | null | undefined, x: number, z: number): boolean {
  return !!pool && Math.hypot(x - pool.x, z - pool.z) < pool.r;
}

/**
 * Breath after this step for a swimmer in a river whose surface is `surface`.
 * `warm`: in the warm pool of a gentle world → full air.
 */
export function riverBreath(b: number, maxB: number, headY: number, surface: number, dt: number, regen: number, warm: boolean): number {
  if (warm) return maxB;
  if (headY < surface) return Math.max(0, b - dt);
  return Math.min(maxB, b + regen * dt);
}

/**
 * The value to leave in `v.breath` so that create-game's air step (lake-level test) ends at `want`:
 * when it thinks the head is under (headY < lakeLevel) it subtracts dt, else it adds regen·dt (clamped to max).
 */
export function preAirStep(want: number, headY: number, lakeLevel: number, dt: number, regen: number): number {
  return headY < lakeLevel ? want + dt : want - regen * dt;
}

/** Share of the river current felt at (x, z): 0 at the centre of the swimming hole (still water), back to 1 at its rim. */
export function poolCalm(pool: RiverPool | null | undefined, x: number, z: number): number {
  if (!pool) return 1;
  const d = Math.hypot(x - pool.x, z - pool.z) / pool.r;
  return d >= 1 ? 1 : d * d;
}

const wasWarm = new WeakMap<object, boolean>();

/**
 * One step for a river swimmer (call after the river swim clamp). Returns true the moment the swimmer enters the warm
 * pool (the caller shows a toast once per entry).
 */
export function riverAirStep(
  p: PoolSwimmer,
  v: PoolAir,
  surface: number,
  lakeLevel: number,
  pool: RiverPool | null | undefined,
  dt: number,
  regen: number,
  hardcore: boolean,
): boolean {
  const warm = !hardcore && !!p.swimming && inWarmPool(pool, p.position.x, p.position.z);
  const entered = warm && !wasWarm.get(p);
  wasWarm.set(p, warm);
  if (!p.swimming || v.breath == null) return entered;
  const maxB = v.maxBreath ?? 20;
  const headY = p.position.y + HEAD_OVER_Y;
  const want = riverBreath(v.breath, maxB, headY, surface, dt, regen, warm);
  v.breath = preAirStep(want, headY, lakeLevel, dt, regen);
  return entered;
}

/** Forget the "was in the warm pool" mark (left the river). */
export function leftRiver(p: PoolSwimmer): void {
  wasWarm.set(p, false);
}
