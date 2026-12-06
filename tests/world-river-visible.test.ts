/**
 * WORLD (owner screenshot via LEAD, 2026-12-06): the drawn v2 ground must not cover the rivers. On the 4–8 m terrain
 * grid a 5 m channel used to be bridged at bank height (a dry ditch, the water hidden under it). Now, on every tier,
 * the drawn ground at a river's centre line is below its water surface wherever the grid is fine (the camera's
 * surroundings), and every lowered vertex lies under the drawn ribbon. The story crossing near camp is checked too.
 */
import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { computeStorySites } from '../shared/story.ts';
import {
  buildGraded,
  GRADED_BANDS,
  RIVER_CUT_MAX_STEP,
  riverRibbonHalf,
  SampleCache,
  snapCentre,
  type Sampler,
  type Tier,
} from '../client/src/render/world2/terrain-graded.ts';

const HALF = 1100;
const ctx = createHeightContext(42, 'moontrail', 2);
const w = ctx.world2!;
const sampler: Sampler = {
  heightAt: ctx.heightAt,
  regionAt: (x, z) => w.regionAt(x, z),
  waterLevel: ctx.waterLevel,
  lake: ctx.lake,
  riverAt: (x, z) => w.riverAt(x, z),
};
const stream = computeStorySites(ctx.camp, ctx.lake, ctx.heightAt, ctx.waterLevel).stream;

/** Height of the drawn grid at (x, z): the triangle of the cell that holds it (cells split along i+j diagonal or not, both checked conservatively: max). */
function meshAt(m: { xs: Float32Array; zs: Float32Array; pos: Float32Array; n: number }, x: number, z: number): { y: number; step: number } {
  const { xs, zs, n } = m;
  let i = 0;
  while (i < n - 2 && xs[i + 1]! <= x) i++;
  let j = 0;
  while (j < n - 2 && zs[j + 1]! <= z) j++;
  const tx = (x - xs[i]!) / (xs[i + 1]! - xs[i]! || 1);
  const tz = (z - zs[j]!) / (zs[j + 1]! - zs[j]! || 1);
  const y = (a: number, b: number) => m.pos[((j + b) * n + (i + a)) * 3 + 1]!;
  const bil = y(0, 0) * (1 - tx) * (1 - tz) + y(1, 0) * tx * (1 - tz) + y(0, 1) * (1 - tx) * tz + y(1, 1) * tx * tz;
  return { y: bil, step: Math.max(xs[i + 1]! - xs[i]!, zs[j + 1]! - zs[j]!) };
}

describe('rivers are not covered by the drawn ground', () => {
  for (const tier of ['low', 'medium', 'high'] as Tier[]) {
    it(`${tier}: around the story crossing the drawn ground is under the water along the river`, () => {
      const bands = GRADED_BANDS[tier];
      const m = buildGraded(bands, snapCentre(stream.x, bands), snapCentre(stream.z, bands), HALF, new SampleCache(sampler), sampler);
      let n = 0, under = 0, worst = -Infinity;
      for (const r of w.rivers) {
        for (const p of r.pts) {
          const a = meshAt(m, p.x, p.z);
          if (a.step > RIVER_CUT_MAX_STEP) continue;
          n++;
          if (a.y <= p.surface + 0.02) under++;
          worst = Math.max(worst, a.y - p.surface);
        }
      }
      console.log(`${tier}: ${under}/${n} river centre samples under the water on the fine rings (worst ${worst.toFixed(2)} m above)`);
      expect(n).toBeGreaterThan(20);
      expect(under / n, 'river centre under the water on the fine rings').toBeGreaterThan(0.97);
      // the crossing itself
      expect(meshAt(m, stream.x, stream.z).y).toBeLessThan(w.riverAt(stream.x, stream.z)!.surface);
      // every lowered vertex is under the drawn ribbon
      for (let v = 0; v < m.n * m.n; v++) {
        const x = m.pos[v * 3]!, y = m.pos[v * 3 + 1]!, z = m.pos[v * 3 + 2]!;
        if (Math.abs(y - ctx.heightAt(x, z)) < 1e-4) continue;
        const rv = w.riverAt(x, z)!;
        expect(rv.d, 'lowered vertex under the ribbon').toBeLessThanOrEqual(riverRibbonHalf(rv.river.width));
      }
    });
  }
});
