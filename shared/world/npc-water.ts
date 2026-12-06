/**
 * T-36 — villagers keep their feet dry. `villagerWet(ctx)` answers "is (x, z) water deeper than a splash?" for the
 * village sim: the lake in both world versions, plus the rivers in v2 (a bridge deck is dry). The sim steers around
 * such water instead of wading in (seen in Lakeside of a v1 world: villagers standing waist-deep in the lake).
 * Only where villagers walk changes; saves, villages and buildings are untouched (family v1 worlds stay as they are).
 */
import type { HeightContext } from '../terrain.ts';
import { SHALLOW_MAX, waterAt } from './water.ts';

const SWIM_DEPTH = 1.3; // BALANCE.swim.swimDepth; only the depth matters here

export function villagerWet(c: HeightContext): (x: number, z: number) => boolean {
  return (x, z) => waterAt(c, x, z, SWIM_DEPTH).depth > SHALLOW_MAX;
}

/** Yaw offsets tried in order when the straight step would enter water: straight, then wider turns both ways (never past 69°). */
export const DETOUR_YAWS = [0, 0.6, -0.6, 1.2, -1.2] as const; // ≤ 69°: every step still gets closer to the target, so a detour always ends

/** A dry place at the water's edge where a fisher stands, and the yaw that faces the water. */
export interface ShoreSpot {
  x: number;
  z: number;
  yaw: number;
}

const FACE_STEPS = 12;
/** Yaw toward water from (x, z) within `reach` m (the first of 12 directions that is wet), or null if none. */
export function waterYaw(wet: (x: number, z: number) => boolean, x: number, z: number, reach = 2.5): number | null {
  for (let i = 0; i < FACE_STEPS; i++) {
    const a = (i / FACE_STEPS) * Math.PI * 2;
    if (wet(x + Math.sin(a) * reach, z + Math.cos(a) * reach)) return a;
  }
  return null;
}

const spotCache = new WeakMap<(x: number, z: number) => boolean, Map<string, ShoreSpot[]>>();
/**
 * Shore places around a village centre, nearest rings first (6..maxR m, 24 directions per ring, at most one spot per
 * direction). Pure function of the world, cached per `wet` predicate and centre: computed once per village.
 * Empty when the village has no water within `maxR` (then fishers keep their old errands).
 */
export function shoreSpots(wet: (x: number, z: number) => boolean, cx: number, cz: number, maxR = 110): ShoreSpot[] {
  let byKey = spotCache.get(wet);
  if (!byKey) spotCache.set(wet, (byKey = new Map()));
  const key = `${Math.round(cx)},${Math.round(cz)},${maxR}`;
  const hit = byKey.get(key);
  if (hit) return hit;
  const out: ShoreSpot[] = [];
  const DIRS = 24;
  const taken = new Set<number>();
  for (let r = 6; r <= maxR && out.length < 8; r += 3) {
    for (let i = 0; i < DIRS; i++) {
      if (taken.has(i)) continue;
      const a = (i / DIRS) * Math.PI * 2;
      const x = cx + Math.sin(a) * r;
      const z = cz + Math.cos(a) * r;
      if (wet(x, z)) {
        taken.add(i); // past the shore in this direction
        continue;
      }
      const yaw = waterYaw(wet, x, z);
      if (yaw === null) continue;
      out.push({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, yaw });
      taken.add(i);
    }
  }
  byKey.set(key, out);
  return out;
}
