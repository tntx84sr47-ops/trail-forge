import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { BALANCE } from '../shared/balance.ts';
import { RIVER_POOL, poolExtra, type River, type RiverPool } from '../shared/world/rivers.ts';
import { waterAt } from '../shared/world/water.ts';

/** W56 (S-5fcf810): one deep swim pool in a v2 river — bed only, mid-river, far from every road / ford / village / the lake. */
describe('W56 river swim pool', () => {
  for (const seed of [7, 42]) {
    it(`seed ${seed}: there is one pool, deep enough to swim, and no road comes near it`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const w = c.world2!;
      const pool = w.pool!;
      expect(pool).toBeTruthy();
      const river = w.rivers.find((r) => r.id === pool.river)!;
      expect(river.width).toBeGreaterThanOrEqual(RIVER_POOL.minWidth);
      // swim depth at the centre, wading again at the rim
      expect(w.riverAt(pool.x, pool.z)!.depth).toBeGreaterThan(BALANCE.swim.swimDepth + 0.2);
      expect(waterAt(c, pool.x, pool.z, BALANCE.swim.swimDepth).kind).toBe('deep');
      // no road / ford / bridge within the clearance
      for (const r of w.roads) for (const q of r.pts) expect(Math.hypot(q.x - pool.x, q.z - pool.z)).toBeGreaterThan(RIVER_POOL.roadClear);
      for (const b of w.bridges) expect(Math.hypot(b.x - pool.x, b.z - pool.z)).toBeGreaterThan(RIVER_POOL.roadClear);
      for (const v of w.villages) expect(Math.hypot(v.x - pool.x, v.z - pool.z)).toBeGreaterThan(v.radius + RIVER_POOL.villageClear);
      expect(Math.hypot(c.lake.x - pool.x, c.lake.z - pool.z)).toBeGreaterThan(c.lakeRadius + RIVER_POOL.lakeClear);
      // only the bed moves: poolExtra is 0 at and beyond the channel edge (unit test below)
      // every other river point stays a wade (≤ swimDepth)
      for (const r of w.rivers) {
        for (const p of r.pts) {
          if (Math.hypot(p.x - pool.x, p.z - pool.z) < pool.r) continue;
          const hit = w.riverAt(p.x, p.z);
          if (hit) expect(hit.depth).toBeLessThan(BALANCE.swim.swimDepth);
        }
      }
    });
  }

  it('poolExtra: full at the centre, zero at the rim and at the bank', () => {
    const river = { id: 'r', width: 8, depth: 0.9 } as River;
    const pool: RiverPool = { river: 'r', x: 0, z: 0, r: 7, depth: 1.7 };
    expect(poolExtra(pool, river, 0, 0)).toBeCloseTo(0.8);
    expect(poolExtra(pool, river, 7, 0)).toBe(0);
    expect(poolExtra(pool, river, 0, 4)).toBe(0);
    expect(poolExtra(pool, river, 3.5, 2)).toBeGreaterThan(0);
  });
});
