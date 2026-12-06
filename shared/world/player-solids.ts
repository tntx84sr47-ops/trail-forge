/**
 * LEAD — the player no longer walks through finished village buildings. One shared footprint list
 * (shared/world/village-solids.ts, the same circles the villagers steer around). Pure: moves a position out of the
 * circle it is inside, along the line from the building's centre, so walking into a wall slides along it.
 * Sprint speed is ≤ 6.4 m/s and dt ≤ 0.1 s, so the step is < 0.7 m, far below the smallest radius (0.9 m): no tunnelling.
 * Only finished buildings count; fields, piers, palisades, gates and buildings under construction stay walkable.
 */
import type { VillageState } from '../villages/types.ts';
import { villageSolids } from './village-solids.ts';

/** Player body radius (m) added to a footprint so the hero's shoulders do not clip the drawn wall. */
export const PLAYER_BODY_R = 0.35;

/** Push (pos) out of every finished building of villages near it. Returns true if the position changed. */
export function pushOutOfSolids(pos: { x: number; z: number }, villages: readonly Pick<VillageState, 'id' | 'buildings' | 'center' | 'radius'>[]): boolean {
  let moved = false;
  for (const v of villages) {
    if (Math.hypot(pos.x - v.center.x, pos.z - v.center.z) > v.radius + 12) continue;
    const list = villageSolids(v).list;
    for (let i = 0; i < list.length; i++) {
      const c = list[i]!;
      const rr = c.r + PLAYER_BODY_R;
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2);
      // exactly at the centre (a building finished on top of the hero): leave towards +x
      const nx = d > 1e-6 ? dx / d : 1;
      const nz = d > 1e-6 ? dz / d : 0;
      pos.x = c.x + nx * rr;
      pos.z = c.z + nz * rr;
      moved = true;
    }
  }
  return moved;
}
