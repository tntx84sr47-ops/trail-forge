import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { bakeGround, sampleBake, SURFACES, SURFACE_STEP, REGION_GROUND } from '../client/src/render/world2/ground-bake.ts';
import { regionList } from '../shared/world/index.ts';

/** T-36 A2: the v2 roads/rivers texture the terrain shader reads (module has no three import, safe for root CI). */
describe('world2 ground bake', () => {
  const w = createHeightContext(20260412, 'moontrail', 2).world2!;
  const bake = bakeGround(w, 1024);

  it('every surface id fits the G channel', () => {
    expect((SURFACES.length - 1) * SURFACE_STEP).toBeLessThanOrEqual(255);
  });

  it('road centres read as inside a road of the right surface', () => {
    let checked = 0;
    for (const r of w.roads) {
      for (let k = 1; k < r.pts.length - 1; k += 3) {
        const p = r.pts[k]!;
        const s = sampleBake(bake, p.x, p.z);
        expect(s.roadEdge).toBeLessThan(0.5);
        checked++;
      }
      const mid = r.pts[r.pts.length >> 1]!;
      // at crossings another road may own the texel; away from nodes the surface must match
      if (Math.min(mid.s, r.length - mid.s) > 25 && !w.roads.some((o) => o !== r && o.pts.some((q) => Math.hypot(q.x - mid.x, q.z - mid.z) < 8))) {
        expect(sampleBake(bake, mid.x, mid.z).surface).toBe(r.surface);
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('river centres read as inside the river, open ground far from both reads as outside', () => {
    for (const r of w.rivers) for (const p of r.pts) expect(sampleBake(bake, p.x, p.z).riverEdge).toBeLessThan(0.5);
    let outside = 0;
    for (let x = -900; x <= 900; x += 150) {
      for (let z = -900; z <= 900; z += 150) {
        const rd = w.roadAt(x, z);
        const rv = w.riverAt(x, z);
        if ((rd && rd.d < 20) || (rv && rv.d < 20)) continue;
        const s = sampleBake(bake, x, z);
        expect(s.roadEdge).toBeGreaterThan(2);
        expect(s.riverEdge).toBeGreaterThan(2);
        outside++;
      }
    }
    expect(outside).toBeGreaterThan(50);
  });

  it('deterministic and every region has a ground palette', () => {
    const again = bakeGround(w, 1024);
    expect(Buffer.from(again.data).equals(Buffer.from(bake.data))).toBe(true);
    for (const r of regionList()) expect(REGION_GROUND[r.id]).toBeDefined();
  });
});
