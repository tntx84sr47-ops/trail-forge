import { describe, expect, it } from 'vitest';
import { V1_FOREST_MAX, V1_LONE_TREES, v1ForestCount, v1WoodsDensity } from '../shared/world/region-trees.ts';
import { v1WoodsCoverAt } from '../shared/world/map-woods.ts';
import { createHeightContext } from '../shared/terrain.ts';

/** WORLD MAP-REAL-9: the family (v1) world gets woods and glades instead of a uniform scatter. */
describe('WORLD MAP-REAL-9 family-world woods', () => {
  it('groves and glades: a real share of dense woods and of open ground; soft edges; per-seed', () => {
    let dense = 0;
    let open = 0;
    let n = 0;
    let maxStep = 0;
    for (let z = -550; z <= 550; z += 10)
      for (let x = -550; x <= 550; x += 10) {
        const d = v1WoodsDensity(7, x, z);
        expect(d).toBeGreaterThanOrEqual(V1_LONE_TREES);
        expect(d).toBeLessThanOrEqual(1);
        if (d > 0.7) dense++;
        if (d < 0.2) open++;
        n++;
        maxStep = Math.max(maxStep, Math.abs(v1WoodsDensity(7, x + 5, z) - d));
      }
    expect(dense / n).toBeGreaterThan(0.15);
    expect(dense / n).toBeLessThan(0.65);
    expect(open / n).toBeGreaterThan(0.15);
    expect(open / n).toBeLessThan(0.7);
    expect(maxStep, 'edges fade over metres, not in one step').toBeLessThan(0.5);
    expect(v1WoodsDensity(7, 100, 100)).toBe(v1WoodsDensity(7, 100, 100));
    let differ = 0;
    for (let i = 0; i < 50; i++) if (Math.abs(v1WoodsDensity(7, i * 37, -i * 23) - v1WoodsDensity(8, i * 37, -i * 23)) > 0.05) differ++;
    expect(differ).toBeGreaterThan(10);
  });

  it('the v1 map woods follow the forest rule: none in the lake clearing, the camp core or outside the 5.5–22 m band', () => {
    const c = createHeightContext(42, 'moontrail', 1);
    const at = (x: number, z: number) => v1WoodsCoverAt(42, c.heightAt, c.camp, c.lake, x, z);
    expect(at(c.lake.x + 20, c.lake.z)).toBe(0);
    expect(at(c.camp.x + 3, c.camp.z)).toBe(0);
    let wooded = 0;
    for (let z = -500; z <= 500; z += 20)
      for (let x = -500; x <= 500; x += 20) {
        const v = at(x, z);
        const y = c.heightAt(x, z);
        if (y < 5.5 || y > 22) expect(v).toBe(0);
        if (v > 0.5) wooded++;
      }
    expect(wooded).toBeGreaterThan(50);
  });

  it('MAP-REAL-10: v1 places 3× the quality count for its groves, capped', () => {
    expect(v1ForestCount(70)).toBe(210);
    expect(v1ForestCount(160)).toBe(480);
    expect(v1ForestCount(220)).toBe(V1_FOREST_MAX);
    expect(v1ForestCount(0)).toBe(0);
  });
});
