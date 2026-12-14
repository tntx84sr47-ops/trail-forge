import { describe, expect, it } from 'vitest';
import {
  BAND_HIGH, BAND_LOW, driftSpeed, fallSpeed, flakeCount, MAX_FLAKES, rainLeft, snowAmount, snowfallOn, snowShare,
} from '../client/src/render/snowfall-model.ts';
import { LINE_FRESH, LINE_MELT } from '../client/src/render/snowline-model.ts';

/** GFX-SNOWFALL: the pure rules (client/src/render/snowfall-model.ts has no three import). */
describe('GFX-SNOWFALL share', () => {
  it('rain well below the line, snow at and above it, sleet in a ~30 m band', () => {
    expect(snowShare(8, LINE_FRESH)).toBe(0); // the camp, even after the freshest snow
    expect(snowShare(160 - BAND_LOW - 0.1, 160)).toBe(0);
    expect(snowShare(160 + BAND_HIGH, 160)).toBe(1);
    expect(snowShare(200, LINE_MELT)).toBe(1); // the peak, even at the highest line
    const mid = snowShare(160 - BAND_LOW / 2, 160);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(0.8);
  });
  it('rises monotonically with height', () => {
    let prev = -1;
    for (let y = 100; y <= 200; y += 2) { const s = snowShare(y, 160); expect(s).toBeGreaterThanOrEqual(prev); prev = s; }
  });
  it('bad numbers give rain, never NaN', () => {
    expect(snowShare(NaN, 160)).toBe(0);
    expect(snowShare(180, NaN)).toBe(0);
  });
});

describe('GFX-SNOWFALL flakes and rain', () => {
  it('no flakes on Low / battery saver (0 streaks) or when there is no snow; capped', () => {
    expect(flakeCount(0, 1)).toBe(0);
    expect(flakeCount(520, 0)).toBe(0);
    expect(flakeCount(520, 1)).toBe(390);
    expect(flakeCount(5000, 1)).toBe(MAX_FLAKES);
  });
  it('the rain keeps exactly the share the snow did not take', () => {
    expect(rainLeft(0.85, 0)).toBe(0.85);
    expect(rainLeft(0.85, 1)).toBe(0);
    expect(rainLeft(0.8, 0.25)).toBeCloseTo(0.6, 9);
    expect(rainLeft(0.8, 7)).toBe(0); // clamped
  });
  it('snow runs denser than the rain it replaces, never above 1', () => {
    expect(snowAmount(0.5, 1)).toBeGreaterThan(0.5);
    expect(snowAmount(1, 1)).toBe(1);
    expect(snowAmount(0.85, 0)).toBe(0);
    expect(snowAmount(-1, 1)).toBe(0);
  });
  it('flakes fall at snow speed (not rain speed: 16–30 m/s in weather.ts) and drift with the wind', () => {
    expect(fallSpeed('rain')).toBeGreaterThanOrEqual(1);
    expect(fallSpeed('rain')).toBeLessThanOrEqual(1.5);
    expect(fallSpeed('storm')).toBeGreaterThan(fallSpeed('rain'));
    expect(fallSpeed('storm')).toBeLessThan(5);
    expect(driftSpeed('rain', 1)).toBeGreaterThan(driftSpeed('rain', 0));
    expect(driftSpeed('storm', 0)).toBeGreaterThan(driftSpeed('rain', 0));
  });
  it('?snowfall=0 switches it off', () => {
    expect(snowfallOn('')).toBe(true);
    expect(snowfallOn('?gpu=1&snowfall=0')).toBe(false);
  });
});
