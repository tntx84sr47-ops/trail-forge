import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { LAKE_LEAVES, lakeDriftDir } from '../shared/world/lake-leaves.ts';

/** W51 (S-0a9153c): the lake leaves drift toward the outflow. */
describe('W51 lake leaves', () => {
  it('v2: the drift points from the lake centre to where lake_outflow starts', () => {
    for (const seed of [7, 42]) {
      const c = createHeightContext(seed, 'moontrail', 2);
      const out = c.world2!.rivers.find((r) => r.id === 'lake_outflow')!;
      expect(out).toBeTruthy();
      const d = lakeDriftDir(c.world2!.rivers, c.lake, c.lakeRadius);
      expect(Math.hypot(d.x, d.z)).toBeCloseTo(1);
      const p = out.pts[0]!;
      const want = Math.atan2(p.z - c.lake.z, p.x - c.lake.x);
      expect(Math.abs(Math.atan2(d.z, d.x) - want)).toBeLessThan(1e-6);
    }
  });

  it('rivers flowing into the lake and far rivers are ignored; none → the fallback breeze', () => {
    const lake = { x: 0, z: 0 };
    const into = { outlet: 'lake', pts: [{ x: 50, z: 0 }] };
    const far = { outlet: 'sea', pts: [{ x: 0, z: 500 }] };
    expect(lakeDriftDir([into, far], lake, 90)).toEqual(LAKE_LEAVES.fallback);
    expect(lakeDriftDir(undefined, lake, 90)).toEqual(LAKE_LEAVES.fallback);
    const d = lakeDriftDir([into, far, { outlet: 'sea', pts: [{ x: 0, z: -100 }] }], lake, 90);
    expect(d.x).toBeCloseTo(0);
    expect(d.z).toBeCloseTo(-1);
  });
});
