import { describe, expect, it } from 'vitest';
import { CANOPY_DOTS, WOODS_RGB, canopyHash, createReliefJob, shadeRelief } from '../shared/world/map-relief.ts';
import { woodsCoverAt } from '../shared/world/map-woods.ts';
import { treeCtx } from '../shared/world/region-trees.ts';
import { regionAt } from '../shared/world2-spawn.ts';
import { createHeightContext } from '../shared/terrain.ts';

/** WORLD MAP-REAL-5: woods on the v2 world map relief, from the same rule as the 3D forest. */
describe('WORLD MAP-REAL-5 woods on the world map', () => {
  const c = createHeightContext(42, 'moontrail', 2);
  const w = c.world2!;
  const ctx = treeCtx(42, c, []);

  it('cover is the tree density where a tree may stand, 0 on trails and rivers; the forest is the most wooded', () => {
    const by: Record<string, { sum: number; n: number }> = {};
    let onRoad = 0;
    let onRoadWooded = 0;
    for (let z = -900; z <= 900; z += 30)
      for (let x = -900; x <= 900; x += 30) {
        const v = woodsCoverAt(ctx, x, z);
        const id = regionAt(x, z);
        expect(v === 0 || (v > 0 && v <= 1)).toBe(true); // MAP-REAL-8: natural-edge density (densityAt)
        (by[id] ??= { sum: 0, n: 0 }).sum += v;
        by[id]!.n++;
        const rd = w.roadAt(x, z);
        if (rd && rd.d < rd.road.halfWidth) {
          onRoad++;
          if (v > 0) onRoadWooded++;
        }
      }
    const mean = (id: string) => by[id]!.sum / by[id]!.n;
    expect(mean('forest')).toBeGreaterThan(0.4);
    expect(mean('forest')).toBeGreaterThan(mean('meadow') * 2.5);
    expect(onRoadWooded).toBe(0);
    expect(onRoad).toBeGreaterThan(0);
    // a river channel point is never wooded
    const rv = w.rivers[0]!;
    const p = rv.pts[Math.floor(rv.pts.length / 2)]!;
    expect(woodsCoverAt(ctx, p.x, p.z)).toBe(0);
  });

  it('full cover turns the relief greener and puts a canopy dot on about half the pixels', () => {
    const flat = () => 12;
    const g = createReliefJob(flat, { minX: 0, maxX: 256, minZ: 0, maxZ: 256 }, 64);
    while (!g.step(1000));
    const bare = shadeRelief(g.grid, { waterLevel: 0, contour: 0, grain: 0 });
    const wood = shadeRelief(g.grid, { waterLevel: 0, contour: 0, grain: 0, woodsAt: () => 1 });
    let gBare = 0;
    let rBare = 0;
    let gWood = 0;
    let rWood = 0;
    const lum = new Map<number, number>();
    for (let p = 0; p < wood.length; p += 4) {
      rBare += bare[p]!;
      gBare += bare[p + 1]!;
      rWood += wood[p]!;
      gWood += wood[p + 1]!;
      lum.set(wood[p + 1]!, (lum.get(wood[p + 1]!) ?? 0) + 1);
    }
    const n = wood.length / 4;
    const dist = (r: number, gg: number, b: number) => Math.hypot(r - WOODS_RGB[0], gg - WOODS_RGB[1], b - WOODS_RGB[2]);
    let bBare = 0;
    let bWood = 0;
    for (let p = 0; p < wood.length; p += 4) {
      bBare += bare[p + 2]!;
      bWood += wood[p + 2]!;
    }
    // wooded ground is darker and nearer the woodland green than the open meadow tint
    expect(dist(rWood / n, gWood / n, bWood / n)).toBeLessThan(dist(rBare / n, gBare / n, bBare / n) * 0.75);
    expect(rWood + gWood + bWood).toBeLessThan((rBare + gBare + bBare) * 0.9);
    // two tones on flat wooded ground: crown dots and the gaps between them
    const counts = [...lum.values()].sort((a, b) => b - a);
    expect(counts.length).toBe(2);
    const dots = counts[1]! / (64 * 64);
    expect(dots).toBeGreaterThan(CANOPY_DOTS - 0.06);
    expect(dots).toBeLessThan(CANOPY_DOTS + 0.06);
  });

  it('the canopy hash is spread evenly over [0, 1)', () => {
    let lo = 0;
    for (let j = 0; j < 100; j++) for (let i = 0; i < 100; i++) if (canopyHash(i, j) < 0.25) lo++;
    expect(lo / 10000).toBeGreaterThan(0.22);
    expect(lo / 10000).toBeLessThan(0.28);
  });
});
