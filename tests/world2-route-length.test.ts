import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { pathLength, trailRoute } from '../shared/world/path.ts';
import { WORLD_MAP } from '../shared/world/map-data.ts';
import { routeLength, villageRouteLength } from '../shared/world/route-length.ts';

const V = WORLD_MAP.villages;
const pairs = V.flatMap((a, i) => V.slice(i + 1).map((b) => [a, b] as const));

describe('T-36 routeLength (road metres for price hints)', () => {
  it('every village pair is connected, symmetric and never shorter than the straight line', () => {
    for (const [a, b] of pairs) {
      const ab = villageRouteLength(a.id, b.id)!;
      const ba = villageRouteLength(b.id, a.id)!;
      const straight = Math.hypot(a.centre[0] - b.centre[0], a.centre[1] - b.centre[1]);
      expect(ab, `${a.id}->${b.id}`).not.toBeNull();
      expect(Math.abs(ab - ba)).toBeLessThan(1e-6);
      expect(ab).toBeGreaterThanOrEqual(straight - 1e-6);
    }
    expect(villageRouteLength('lakeside', 'nowhere')).toBeNull();
    expect(villageRouteLength('lakeside', 'lakeside')).toBe(0);
  });

  it('agrees with the walked trail route (built roads + A* legs) within 20 % on two seeds', () => {
    for (const seed of [1, 777]) {
      const c = createHeightContext(seed, 'moontrail', 2);
      for (const [a, b] of pairs) {
        const pa = { x: a.centre[0], z: a.centre[1] };
        const pb = { x: b.centre[0], z: b.centre[1] };
        const walked = pathLength(trailRoute(c, pa, pb)!);
        const est = routeLength(pa, pb)!;
        expect(Math.abs(est - walked) / walked, `${seed} ${a.id}->${b.id}: est ${est.toFixed(0)} walked ${walked.toFixed(0)}`).toBeLessThan(0.2);
      }
    }
  });

  it('is cheap: 1000 village quotes well under 50 ms', () => {
    const t0 = performance.now();
    for (let k = 0; k < 1000; k++) {
      const [a, b] = pairs[k % pairs.length]!;
      villageRouteLength(a.id, b.id);
    }
    expect(performance.now() - t0).toBeLessThan(50);
  });
});
