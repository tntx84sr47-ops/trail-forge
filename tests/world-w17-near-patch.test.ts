/**
 * W17: the v1 near patch (client/src/render/near-patch-grid.ts, pure). The coarse v1 grid stays as it was (phone triangle
 * budget); a ~320 m patch with ~5 m cells follows the camera. Pins: no cracks at the patch edge (edge posts lie on the
 * coarse surface), feet error inside the patch (drawn vs exact) well under the old coarse error, layout stays in the plane.
 */
import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { coarseDrawn, PATCH, patchDrawn, patchHeights, patchLayout, patchStale, type CoarseGrid } from '../client/src/render/near-patch-grid.ts';

const base = createHeightContext(42, 'moontrail', 1);
const SEGS = { low: 80, medium: 120, high: 180, ultra: 220 } as const;

describe('W17 v1 near patch', () => {
  for (const [q, seg] of Object.entries(SEGS)) {
    it(`${q}: snapped to coarse cells, ~5 m cells, ~320 m side, inside the plane`, () => {
      const g: CoarseGrid = { size: 1600, seg };
      const p = patchLayout(g, base.camp.x, base.camp.z);
      expect(p.cell).toBeLessThanOrEqual(PATCH.cell + 1e-9);
      expect(p.cell).toBeGreaterThan(3);
      expect(Math.abs(p.side - PATCH.side)).toBeLessThan(1600 / seg);
      expect(Math.abs(base.camp.x - (p.x0 + p.side / 2))).toBeLessThan(1600 / seg);
      expect((p.n + 1) ** 2 * 2).toBeLessThan(q === 'ultra' ? 20_000 : 12_000); // ~8k triangles (16k on Ultra)
      const edge = patchLayout(g, 5000, -5000); // camera far outside: patch clamps to the plane corner
      expect(edge.x0 + edge.side).toBeLessThanOrEqual(800 + 1e-6);
      expect(edge.z0).toBeGreaterThanOrEqual(-800 - 1e-6);
    });
  }

  it('edge posts lie on the coarse surface: no crack anywhere along the patch border', () => {
    for (const seg of Object.values(SEGS)) {
      const g: CoarseGrid = { size: 1600, seg };
      const p = patchLayout(g, base.camp.x + 37, base.camp.z - 51);
      const h = patchHeights(g, p, base.heightAt);
      for (let t = 0; t <= p.side; t += 0.7)
        for (const [x, z] of [[p.x0 + t, p.z0], [p.x0 + t, p.z0 + p.side], [p.x0, p.z0 + t], [p.x0 + p.side, p.z0 + t]] as const) {
          expect(Math.abs(patchDrawn(p, h, x, z)! - coarseDrawn(g, base.heightAt, x, z))).toBeLessThan(1e-3);
        }
    }
  });

  it('inside the patch the drawn ground is close to the exact one (was max 1.4 m on Low)', () => {
    const g: CoarseGrid = { size: 1600, seg: SEGS.low };
    const p = patchLayout(g, base.camp.x, base.camp.z);
    const h = patchHeights(g, p, base.heightAt);
    let sum = 0, mx = 0, mxCoarse = 0, n = 0;
    let s = 1;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 20000; k++) {
      // the inner part (the edge ring follows the coarse surface by design)
      const x = p.x0 + p.cell + rnd() * (p.side - 2 * p.cell), z = p.z0 + p.cell + rnd() * (p.side - 2 * p.cell);
      const e = Math.abs(patchDrawn(p, h, x, z)! - base.heightAt(x, z));
      sum += e; mx = Math.max(mx, e); n++;
      mxCoarse = Math.max(mxCoarse, Math.abs(coarseDrawn(g, base.heightAt, x, z) - base.heightAt(x, z)));
    }
    expect(sum / n).toBeLessThan(0.06);
    expect(mx).toBeLessThan(0.5);
    expect(mxCoarse).toBeGreaterThan(0.8); // the coarse grid alone misses by more than that here
  });

  it('re-centres only after a quarter of the side', () => {
    const g: CoarseGrid = { size: 1600, seg: SEGS.medium };
    const p = patchLayout(g, 0, 0);
    expect(patchStale(g, null, 0, 0)).toBe(true);
    expect(patchStale(g, p, 30, -30)).toBe(false);
    expect(patchStale(g, p, 120, 0)).toBe(true);
    expect(patchDrawn(p, patchHeights(g, p, base.heightAt), 700, 700)).toBeNull();
  });
});
