import { describe, expect, it } from 'vitest';
import { densityAt, EDGE_M, REGION_TREES } from '../shared/world/region-trees.ts';
import { regionAt } from '../shared/world2-spawn.ts';

/** WORLD MAP-REAL-8: forest edges are natural — blurred across region borders, with clearings and tongues. */
describe('WORLD MAP-REAL-8 forest edges', () => {
  const seed = 42;

  it('walking out of the forest the density falls off gradually, not in one step at the polygon line', () => {
    // find forest → other-region crossings on east-west lines; along each, compare the noise-free blur on both sides
    let crossings = 0;
    let maxJump = 0;
    for (let z = -900; z <= 900; z += 60)
      for (let x = -950; x < 950; x += 5) {
        const a = regionAt(x, z);
        const b = regionAt(x + 5, z);
        if (a === b || (a !== 'forest' && b !== 'forest')) continue;
        crossings++;
        // 5 m across the polygon line the density changes by a small step only
        const d0 = densityAt(seed, x, z);
        const d1 = densityAt(seed, x + 5, z);
        maxJump = Math.max(maxJump, Math.abs(d1 - d0));
      }
    expect(crossings).toBeGreaterThan(5);
    const hard = Math.abs(REGION_TREES.forest.density - REGION_TREES.meadow.density);
    expect(maxJump, 'no cliff at the polygon line').toBeLessThan(hard * 0.45);
  });

  it('the blur reaches EDGE_M: deep inside a region it keeps that region on average; the forest stays the densest', () => {
    const mean = (id: string): number => {
      let s = 0;
      let n = 0;
      for (let z = -1000; z <= 1000; z += 23)
        for (let x = -1000; x <= 1000; x += 23) {
          if (regionAt(x, z) !== id) continue;
          // only points at least EDGE_M from any other region
          let deep = true;
          for (const [dx, dz] of [[EDGE_M, 0], [-EDGE_M, 0], [0, EDGE_M], [0, -EDGE_M]]) if (regionAt(x + dx!, z + dz!) !== id) deep = false;
          if (!deep) continue;
          s += densityAt(seed, x, z);
          n++;
        }
      return n ? s / n : NaN;
    };
    const forest = mean('forest');
    const meadow = mean('meadow');
    expect(forest).toBeGreaterThan(0.75); // dense, with some clearings (clamped at 1)
    expect(meadow).toBeGreaterThan(REGION_TREES.meadow.density * 0.75);
    expect(meadow).toBeLessThan(REGION_TREES.meadow.density * 1.3);
    expect(forest).toBeGreaterThan(meadow * 2.5);
  });

  it('noise makes clearings and tongues: inside one region the density varies; deterministic per seed', () => {
    const vals: number[] = [];
    for (let z = -400; z <= 400; z += 17) for (let x = -400; x <= 400; x += 17) if (regionAt(x, z) === 'meadow') vals.push(densityAt(seed, x, z));
    const m = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - m) ** 2, 0) / vals.length);
    expect(sd / m).toBeGreaterThan(0.15);
    expect(densityAt(seed, 123, -45)).toBe(densityAt(seed, 123, -45));
    expect(densityAt(seed, 123, -45)).not.toBe(densityAt(seed + 1, 123, -45));
  });
});
