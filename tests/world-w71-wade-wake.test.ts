import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { bridgeDeckAt, riverFlow, waterAt } from '../shared/world/water.ts';
import { wadeWake } from '../shared/world/wade-wake.ts';

/** W71 (S-b59c3af): a wake round a wading hero's legs, pointing downstream; none on land, in the lake, swimming or riding. */
const SWIM = 1.3;
const hero = (x: number, y: number, z: number, o: { swimming?: boolean; mounted?: boolean } = {}) => ({ position: { x, y, z }, ...o });

describe('W71 wade wake', () => {
  for (const seed of [7, 20260412]) {
    it(`seed ${seed}: standing in every v2 river shows a wake downstream; jumping, swimming, riding, the lake and land do not`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      let tested = 0;
      for (const r of c.world2!.rivers) {
        const spot = r.pts.slice(3, -3).find((p) => {
          const h = waterAt(c, p.x, p.z, SWIM);
          return Math.hypot(p.x - c.lake.x, p.z - c.lake.z) > c.lakeRadius + 30 && !bridgeDeckAt(c, p.x, p.z) && h.source === 'river' && h.kind === 'ford';
        });
        if (!spot) continue;
        const g = c.heightAt(spot.x, spot.z);
        const wk = wadeWake(c, hero(spot.x, g + 1, spot.z), SWIM)!; // standing: y is 1 m above the bed
        expect(wk).not.toBeNull();
        const f = riverFlow(r, spot.x, spot.z);
        expect(wk.ux * f.ux + wk.uz * f.uz).toBeGreaterThan(0.99); // downstream
        expect(wk.strength).toBeGreaterThan(0.3);
        expect(wk.strength).toBeLessThanOrEqual(1);
        expect(wk.surface).toBeGreaterThan(g);
        expect(wadeWake(c, hero(spot.x, wk.surface + 1.5, spot.z), SWIM)).toBeNull(); // mid-jump
        expect(wadeWake(c, { position: { x: spot.x, y: g + 0.7, z: spot.z }, crouching: true }, SWIM)).not.toBeNull();
        expect(wadeWake(c, hero(spot.x, g + 1, spot.z, { swimming: true }), SWIM)).toBeNull();
        expect(wadeWake(c, hero(spot.x, g + 1, spot.z, { mounted: true }), SWIM)).toBeNull();
        tested++;
      }
      expect(tested).toBeGreaterThan(0);
      expect(wadeWake(c, hero(c.lake.x, c.heightAt(c.lake.x, c.lake.z) + 1, c.lake.z), SWIM)).toBeNull(); // lake: no current
      expect(wadeWake(c, hero(c.camp.x, c.heightAt(c.camp.x, c.camp.z) + 1, c.camp.z), SWIM)).toBeNull(); // land
    });
  }
  it('world v1 has no rivers and no wake', () => {
    const c = createHeightContext(7, 'moontrail', 1);
    expect(wadeWake(c, hero(c.camp.x, 0, c.camp.z))).toBeNull();
  });
});
