import { describe, it, expect } from 'vitest';
import { HERO_GEAR_FULL_DIST } from '../client/src/world/build-lod-budget.ts';
import { gearLodLevel, HERO_GEAR_MID_DIST } from '../client/src/actors/gear-lod.ts';

describe('G188 worn gear LOD', () => {
  it('bands: full ≤25, mid ≤60, far beyond', () => {
    expect(HERO_GEAR_FULL_DIST).toBe(25);
    expect(HERO_GEAR_MID_DIST).toBeCloseTo(60);
    expect(gearLodLevel(0)).toBe(0);
    expect(gearLodLevel(25)).toBe(0);
    expect(gearLodLevel(26)).toBe(1);
    expect(gearLodLevel(60)).toBe(1);
    expect(gearLodLevel(61)).toBe(2);
  });
});
