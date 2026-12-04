import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { trailRoute } from '../shared/world/path.ts';
import { waterAt, bridgeDeckAt } from '../shared/world/water.ts';

describe('world2 W4c — route line to the goal', () => {
  it('camp → every village: starts at you, ends at the goal, follows trails, no deep water off a bridge, fast', () => {
    for (const seed of [1, 20260412]) {
      const c = createHeightContext(seed, 'moontrail', 2);
      const w = c.world2!;
      for (const v of w.villages) {
        const from = { x: c.camp.x + 3, z: c.camp.z - 2 };
        const t0 = performance.now();
        const pts = trailRoute(c, from, { x: v.x, z: v.z })!;
        const ms = performance.now() - t0;
        expect(pts.length).toBeGreaterThan(2);
        expect(pts[0]).toEqual(from);
        const end = pts[pts.length - 1]!;
        expect(Math.hypot(end.x - v.x, end.z - v.z)).toBeLessThan(20);
        let on = 0;
        let all = 0;
        let deep = 0;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1]!;
          const b = pts[i]!;
          const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2));
          for (let s = 0; s < n; s++) {
            const x = a.x + ((b.x - a.x) * s) / n;
            const z = a.z + ((b.z - a.z) * s) / n;
            all++;
            const rd = w.roadAt(x, z);
            if (rd && rd.d < rd.road.halfWidth + 4) on++;
            if (waterAt(c, x, z, 1.3).kind === 'deep' && !bridgeDeckAt(c, x, z)) deep++;
          }
        }
        expect(deep, `${seed} ${v.id}`).toBe(0);
        expect(on / all, `${seed} ${v.id}`).toBeGreaterThan(0.6);
        expect(ms, `${seed} ${v.id}`).toBeLessThan(1500);
      }
    }
  });

  it('a goal a few metres away is a short direct route', () => {
    const c = createHeightContext(1, 'moontrail', 2);
    const pts = trailRoute(c, { x: c.camp.x, z: c.camp.z }, { x: c.camp.x + 25, z: c.camp.z + 10 })!;
    expect(pts.length).toBeGreaterThanOrEqual(2);
    let l = 0;
    for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z);
    expect(l).toBeLessThan(60);
  });

  it('no world v2 → null', () => {
    expect(trailRoute(createHeightContext(1, 'moontrail', 1), { x: 0, z: 0 }, { x: 50, z: 0 })).toBeNull();
  });
});
