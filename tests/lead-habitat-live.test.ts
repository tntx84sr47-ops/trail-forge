/* LEAD ART-INT-5: live habitat layer rules (pure model + ChatGPT's habitatPatch on a live-like ground). */
import { describe, it, expect } from 'vitest';
import { habitatQuality, habitatRegion, needsRebuild, slopeAt, blockedBy, liveSample, keepClear, PATCH_RADIUS, REBUILD_DIST } from '../client/src/render/habitat-live-model.ts';
import { habitatPatch, LIMITS } from '../client/src/render/gfx/habitat-art-data.mjs';

const flat = () => 0;
describe('habitat live (ART-INT-5)', () => {
  it('Low tier and battery saver draw nothing; other tiers map to the same tier', () => {
    expect(habitatQuality('low', false)).toBeNull();
    expect(habitatQuality('high', true)).toBeNull();
    expect(habitatQuality('medium', false)).toBe('medium');
    expect(habitatQuality('ultra', false)).toBe('ultra');
  });
  it('region ids map to habitat regions, anything else is meadow', () => {
    expect(habitatRegion('lake')).toBe('lake');
    expect(habitatRegion('ridge')).toBe('ridge');
    expect(habitatRegion('wild')).toBe('meadow');
  });
  it('rebuilds on first call, on a changed key, and after walking past the threshold only', () => {
    expect(needsRebuild(null, 0, 0, 'a')).toBe(true);
    const last = { x: 0, z: 0, key: 'a' };
    expect(needsRebuild(last, REBUILD_DIST - 1, 0, 'a')).toBe(false);
    expect(needsRebuild(last, REBUILD_DIST + 1, 0, 'a')).toBe(true);
    expect(needsRebuild(last, 0, 0, 'b')).toBe(true);
    expect(PATCH_RADIUS).toBeGreaterThan(REBUILD_DIST * 2);
  });
  it('slope is rise per metre and zero on flat ground', () => {
    expect(slopeAt(flat, 3, 3)).toBe(0);
    expect(slopeAt((x) => x * 0.5, 3, 3)).toBeCloseTo(0.5, 5);
  });
  it('plants keep clear of builds and village buildings', () => {
    const spots = keepClear([{ x: 10, z: 10 }], [{ buildings: [{ x: -4, z: 2 }] }]);
    expect(spots).toHaveLength(2);
    expect(blockedBy(spots, 10.5, 10.5)).toBe(true);
    expect(blockedBy(spots, -4, 3)).toBe(true);
    expect(blockedBy(spots, 20, 20)).toBe(false);
    expect(keepClear(undefined, [])).toEqual([]);
  });
  it('a patch on live-like ground is deterministic, capped by the tier, and empty plants stay out of the cleared spot', () => {
    const spots = [{ x: 0, z: 0 }];
    const input = { seed: 7, cx: 2, cz: 2, region: 'meadow' as const, quality: 'medium' as const, radius: PATCH_RADIUS, sample: liveSample(flat, -5, spots) };
    const a = habitatPatch(input), b = habitatPatch(input);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(50);
    expect(a.length).toBeLessThanOrEqual(LIMITS.medium);
    expect(a.some((p) => Math.hypot(p.x, p.z) < 1.8)).toBe(false);
  });
  it('lake shore grows reeds and cattails; a bad height gives nothing instead of a crash', () => {
    const shore = (x: number) => (x < 0 ? -0.2 : 0.3);
    const p = habitatPatch({ seed: 3, cx: 0, cz: 0, region: 'lake', quality: 'high', radius: 20, sample: liveSample(shore, 0, []) });
    expect(p.some((q) => q.kind === 'reed' || q.kind === 'cattail' || q.kind === 'sedge')).toBe(true);
    expect(habitatPatch({ seed: 1, cx: 0, cz: 0, quality: 'high', sample: liveSample(() => NaN, 0, []) })).toEqual([]);
  });
});
