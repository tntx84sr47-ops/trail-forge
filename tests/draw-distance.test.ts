import { describe, it, expect } from 'vitest';
import {
  RESOURCE_DRAW_DIST,
  RESOURCE_DRAW_MAX,
  FAUNA_DRAW_DIST_FLY,
  FAUNA_DRAW_DIST_GROUND,
  FAUNA_DRAW_MAX,
  BUILD_DRAW_DIST,
  BUILD_DRAW_MAX,
} from '../client/src/world/lod.ts';

/** Behavior: mid-range LOD must stay wide enough that props don't pop only at feet. */
describe('world draw distance (anti pop-in)', () => {
  it('keeps mid-range resource / fauna / build budgets', () => {
    expect(RESOURCE_DRAW_DIST).toBeGreaterThanOrEqual(60);
    expect(RESOURCE_DRAW_MAX).toBeGreaterThanOrEqual(8);
    expect(FAUNA_DRAW_DIST_FLY).toBeGreaterThanOrEqual(FAUNA_DRAW_DIST_GROUND);
    expect(FAUNA_DRAW_DIST_GROUND).toBeGreaterThanOrEqual(50);
    expect(FAUNA_DRAW_MAX).toBeGreaterThanOrEqual(3);
    expect(BUILD_DRAW_DIST).toBeGreaterThanOrEqual(70);
    expect(BUILD_DRAW_MAX).toBeGreaterThanOrEqual(8);
  });

  it('ranks nearest nodes inside the draw ring', () => {
    const focus = { x: 0, z: 0 };
    const nodes = [
      { id: 'far', x: 200, z: 0 },
      { id: 'mid', x: 40, z: 0 },
      { id: 'near', x: 5, z: 0 },
    ];
    const ranked = nodes
      .map((n) => ({ n, d: Math.hypot(n.x - focus.x, n.z - focus.z) }))
      .filter((x) => x.d < RESOURCE_DRAW_DIST)
      .sort((a, b) => a.d - b.d)
      .slice(0, RESOURCE_DRAW_MAX);
    expect(ranked.map((x) => x.n.id)).toEqual(['near', 'mid']);
    expect(ranked.every((x) => x.d < RESOURCE_DRAW_DIST)).toBe(true);
  });
});
