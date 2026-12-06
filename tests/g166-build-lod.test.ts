import { describe, it, expect } from 'vitest';
import {
  BUILD_LOD_NEAR,
  BUILD_LOD_MID,
  HERO_GEAR_FULL_DIST,
  buildLodLevel,
  triangleBudget,
} from '../client/src/world/build-lod-budget.ts';
import { BUILD_DRAW_DIST, BUILD_DRAW_MAX } from '../client/src/world/lod.ts';

describe('G166 building LOD budgets', () => {
  it('bands near/mid/far and budgets shrink', () => {
    expect(BUILD_LOD_NEAR).toBe(40);
    expect(BUILD_LOD_MID).toBe(80);
    expect(HERO_GEAR_FULL_DIST).toBe(25);
    expect(buildLodLevel(0)).toBe(0);
    expect(buildLodLevel(40)).toBe(0);
    expect(buildLodLevel(41)).toBe(1);
    expect(buildLodLevel(80)).toBe(1);
    expect(buildLodLevel(81)).toBe(2);
    expect(triangleBudget(2)).toBeLessThan(triangleBudget(1));
    expect(BUILD_DRAW_DIST).toBeGreaterThanOrEqual(BUILD_LOD_MID);
    expect(BUILD_DRAW_MAX).toBeGreaterThan(0);
  });
});
