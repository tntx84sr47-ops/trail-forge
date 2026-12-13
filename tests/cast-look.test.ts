import { describe, expect, it } from 'vitest';
import { CAST_BUDGET, castLookOn, castTier, talkOpen } from '../client/src/actors/cast-look-model.ts';

describe('cast look', () => {
  it('is the default, and stays off for the old sculpt and the hero-review URLs', () => {
    expect(castLookOn('')).toBe(true);
    expect(castLookOn('?gpu=1')).toBe(true);
    expect(castLookOn('?castlook=0')).toBe(false);
    expect(castLookOn('?jac=0&castlook=0')).toBe(false);
    expect(castLookOn('?heroart=0')).toBe(false);
    expect(castLookOn('?herov2=hero-g1-father-a-starter')).toBe(false);
    expect(castLookOn('?gpu=1&herohead=authored')).toBe(false);
    expect(castLookOn('?herooutfit=tailored')).toBe(false);
  });

  it('uses near in the play camera, mid as the figure shrinks, far when it is small', () => {
    expect(castTier(4, 'near', false)).toBe('near');
    expect(castTier(10, 'near', false)).toBe('mid');
    expect(castTier(18, 'near', false)).toBe('far');
    expect(castTier(10, 'far', false)).toBe('mid');
    expect(castTier(5, 'mid', false)).toBe('near');
    expect(castTier(3, 'near', true)).toBe('far');
  });

  it('opens the jaw while someone is speaking and keeps a small idle otherwise', () => {
    expect(talkOpen(false, false, 0)).toBe(0);
    expect(talkOpen(true, false, 236)).toBeGreaterThan(0.2);
    expect(talkOpen(false, true, 596)).toBeGreaterThan(0.05);
    expect(talkOpen(false, true, 596)).toBeLessThan(talkOpen(true, false, 236));
  });

  it('caps the near hero inside the phone band and under the old play-camera art', () => {
    expect(CAST_BUDGET.heroNearTris).toBeLessThanOrEqual(35000);
    expect(CAST_BUDGET.heroNearTris).toBeGreaterThan(20000);
    expect(CAST_BUDGET.heroMidTris).toBeLessThanOrEqual(10000);
    expect(CAST_BUDGET.heroFarTris).toBeLessThanOrEqual(2500);
    expect(CAST_BUDGET.heroNearCalls).toBeLessThanOrEqual(16);
  });
});
