/**
 * WORLD W124 V1-WOODS — the family (v1) world's woods planted by groves (client/src/render/world2/v1-forest.ts, pure):
 * the budget by quality, the grove points deterministic, inside the MAP-REAL-9 woods field (its dense heart), and never
 * on the camp, a village, a family's build or farm, or a footpath.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { v1WoodsDensity } from '../shared/world/region-trees.ts';
import { pathEdgeDist } from '../shared/world/v1-brook-banks.ts';
import { v1Paths } from '../shared/world/v1-paths.ts';
import { V1_WOODS, v1WoodsClear, v1WoodsCount, v1WoodsOn, v1WoodsPlan } from '../client/src/render/world2/v1-forest.ts';

const stateOf = (seed: number) => {
  const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  return g.state;
};
const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
};

describe('W124 v1 woods', () => {
  it('budget: quality count × factor, low / battery smaller, clamped', () => {
    expect(v1WoodsCount(70)).toBe(V1_WOODS.min);
    expect(v1WoodsCount(160, 'high')).toBe(800);
    expect(v1WoodsCount(160, 'high', true)).toBe(480);
    expect(v1WoodsCount(90, 'low')).toBe(V1_WOODS.min);
    expect(v1WoodsCount(400, 'ultra')).toBe(V1_WOODS.max);
    expect(v1WoodsOn('?v1woods=0')).toBe(false);
    expect(v1WoodsOn('')).toBe(true);
  });

  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: deterministic grove points in the woods' heart, clear of camp, villages and paths`, () => {
      const st = stateOf(seed);
      const a = v1WoodsPlan(st, 800, rng(seed));
      const b = v1WoodsPlan(st, 800, rng(seed));
      expect(a).toEqual(b);
      expect(a.length).toBeGreaterThan(800);
      const c = createHeightContext(seed, 'moontrail', 1);
      const villages = st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
      const paths = v1Paths(c, seed, villages);
      let dSum = 0;
      for (const p of a) {
        expect(Math.hypot(p.x - st.camp.x, p.z - st.camp.z)).toBeGreaterThanOrEqual(V1_WOODS.campClear);
        for (const v of villages) expect(Math.hypot(p.x - v.x, p.z - v.z)).toBeGreaterThanOrEqual(v.r + V1_WOODS.villageClear);
        expect(pathEdgeDist(paths, p.x, p.z)).toBeGreaterThanOrEqual(V1_WOODS.pathClear);
        dSum += v1WoodsDensity(seed, p.x, p.z);
      }
      // the field's mean over the square is low (meadows and lone trees); the planted trees stand where it is dense
      let fSum = 0, fN = 0;
      for (let x = -V1_WOODS.spread; x <= V1_WOODS.spread; x += 25) for (let z = -V1_WOODS.spread; z <= V1_WOODS.spread; z += 25) { fSum += v1WoodsDensity(seed, x, z); fN++; }
      expect(dSum / a.length).toBeGreaterThan(1.5 * (fSum / fN));
      expect(dSum / a.length).toBeGreaterThan(0.85);
    });
  }

  it('a family build or farm keeps its ground: no tree planted on it (old worlds are never broken)', () => {
    const st = stateOf(42);
    const plan0 = v1WoodsPlan(st, 800, rng(9));
    const p = plan0[Math.floor(plan0.length / 2)]!; // a spot inside a wood
    st.builds = [...(st.builds ?? []), { id: 'b-test', x: p.x, z: p.z } as never];
    expect(v1WoodsClear(st)(p.x, p.z)).toBe(false);
    for (const q of v1WoodsPlan(st, 800, rng(9))) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThanOrEqual(V1_WOODS.builtClear - 1e-9);
  });
});
