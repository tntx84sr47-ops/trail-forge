/**
 * T-36 WQ1 stage 2 — villagers walk around finished village buildings instead of through them. The game has no
 * building collision at all (not for the player either); this is the villagers' share: each finished building is a
 * circle sized like its drawn mesh (client/src/world/builds.ts sizes), and the sim steers around it, and a target
 * inside one (a market's centre, a hearth at the square) is reached at its edge. Fields, piers, palisades and gates
 * stay walkable, as do buildings still under construction (builders work inside them). Pure, cached per layout.
 */
import type { VillageState } from '../villages/types.ts';

/** Footprint radius (m) of a finished building; 0 = walkable. Matches the drawn sizes in client/src/world/builds.ts. */
export const SOLID_R: Record<string, number> = {
  house: 2.3,
  warehouse: 2.6,
  market: 2.6,
  hall: 3.3,
  tower: 1.8,
  workshop: 1.9,
  forge: 1.9,
  well: 0.9,
  hearth: 1.1,
  shrine: 1.1,
};

export interface Solids {
  readonly list: readonly { x: number; z: number; r: number }[];
  /** Index of the solid containing (x, z), or -1. */
  at(x: number, z: number): number;
}

const cache = new Map<string, Solids>();

export function villageSolids(v: Pick<VillageState, 'id' | 'buildings'>): Solids {
  let key = v.id;
  for (const b of v.buildings) if (b.stage === 'done' && SOLID_R[b.type]) key += `|${b.type}${Math.round(b.x * 10)},${Math.round(b.z * 10)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const list = v.buildings.filter((b) => b.stage === 'done' && SOLID_R[b.type]).map((b) => ({ x: b.x, z: b.z, r: SOLID_R[b.type]! }));
  const s: Solids = {
    list,
    at(x, z) {
      for (let i = 0; i < list.length; i++) {
        const c = list[i]!;
        const dx = x - c.x;
        const dz = z - c.z;
        if (dx * dx + dz * dz < c.r * c.r) return i;
      }
      return -1;
    },
  };
  if (cache.size > 256) cache.clear();
  cache.set(key, s);
  return s;
}

/** How close a walker must get to (tx, tz): the edge of the solid the target lies in (+0.45 m), else 0.6 m. */
export function arriveRadius(s: Solids, tx: number, tz: number): number {
  const i = s.at(tx, tz);
  if (i < 0) return 0.6;
  const c = s.list[i]!;
  return c.r - Math.hypot(tx - c.x, tz - c.z) + 0.45;
}

/** Look-ahead for solids: turn early enough that a ≤ 69° detour clears a round footprint. */
export const SOLID_LOOK_M = 1.1;
