import { describe, expect, it } from 'vitest';
import { isLanternGlow, isNight, pickNearest, POOL_BY_QUALITY } from '../client/src/render/lantern-lights-pure.ts';

// linear colours as three.js stores them: '#ffb64e' (village lamp) ≈ (1, .47, .076), '#e8a030' (hand lantern) ≈ (.80, .35, .03)
describe('LEAD S-6376c66 lantern lights', () => {
  it('amber lantern glass counts, fire and dim day lamps do not', () => {
    expect(isLanternGlow(1, 0.47, 0.076, 0.85)).toBe(true);
    expect(isLanternGlow(0.8, 0.35, 0.03, 0.55)).toBe(true);
    expect(isLanternGlow(1, 0.47, 0.076, 0.06)).toBe(false); // the same lamp by day
    expect(isLanternGlow(1, 0.14, 0, 1)).toBe(false); // fire orange
    expect(isLanternGlow(0.2, 0.6, 1, 1)).toBe(false); // blue glow
    expect(isLanternGlow(1, 1, 1, 1)).toBe(false); // white
  });
  it('only High and Ultra get lights; never more than the pool; nearest first within 45 m', () => {
    expect(POOL_BY_QUALITY).toEqual({ high: 2, ultra: 4 });
    const c = [{ x: 30, y: 0, z: 0 }, { x: 3, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }];
    expect(pickNearest(c, { x: 0, y: 0, z: 0 }, 2)).toEqual([1, 3]);
    expect(pickNearest(c, { x: 0, y: 0, z: 0 }, 4)).toEqual([1, 3, 0]);
  });
  it('night window', () => {
    expect([0.1, 0.5, 0.9].map(isNight)).toEqual([true, false, true]);
  });
});
