/**
 * GFX-HORIZON H1 (client/src/render/horizon-model.ts, no three import): the rings of distant country sit inside the
 * camera's far plane, rise toward the Ridge, stay low enough to read as distant land, wrap round seamlessly, carry snow
 * only on the far ring's high crests, and fade more with distance, at their foot and in fog.
 */
import { describe, expect, it } from 'vitest';
import { HORIZON, RINGS, elevationDeg, sunOnBand, hazeAt, horizonOn, ridgeAngle, ridgeHeight } from '../client/src/render/horizon-model.ts';

describe('GFX-HORIZON H1: distant country', () => {
  const ra = ridgeAngle({ x: 0, z: 0 });

  it('rings sit between the world edge and the far plane, further rings higher and hazier', () => {
    let prev = 0, prevHaze = 0;
    for (const r of RINGS) {
      expect(r.radius).toBeGreaterThan(1000); // beyond the playable land (±980 m)
      expect(r.radius).toBeLessThan(1600 - 60); // inside the camera far plane (camera/rig.ts)
      expect(r.radius).toBeGreaterThan(prev);
      expect(r.haze).toBeGreaterThan(prevHaze);
      prev = r.radius;
      prevHaze = r.haze;
    }
    expect(Number.isFinite(RINGS[RINGS.length - 1]!.snowAbove)).toBe(true);
    expect(RINGS.slice(0, -1).every((r) => r.snowAbove === Infinity)).toBe(true);
  });

  for (const seed of [1, 42, 9001]) {
    it(`seed ${seed}: heights low on the far side, higher toward the Ridge, seamless, deterministic`, () => {
      RINGS.forEach((r, i) => {
        let toward = 0, away = 0, maxEl = 0, snowCols = 0;
        const N = 360;
        for (let k = 0; k < N; k++) {
          const a = (k / N) * Math.PI * 2;
          const h = ridgeHeight(seed, i, a, ra);
          expect(h).toBeGreaterThanOrEqual(r.base - 1e-9);
          expect(h).toBeLessThanOrEqual((r.base + r.amp) * (1 + r.ridgeLift) + 1e-9);
          maxEl = Math.max(maxEl, elevationDeg(h, r.radius, 10));
          if (h > r.snowAbove) snowCols++;
          const d = Math.cos(a - ra);
          if (d > 0.9) toward += h; else if (d < -0.9) away += h;
        }
        if (r.ridgeLift >= 0.5) expect(toward).toBeGreaterThan(away); // the mountains rise toward the Ridge
        expect(maxEl).toBeLessThan(14); // distant land, not a wall
        if (i === RINGS.length - 1) {
          expect(snowCols).toBeGreaterThan(0); // some snowy crests...
          expect(snowCols).toBeLessThan(N * 0.25); // ...only on the high ones
        }
        // seamless at the wrap
        expect(ridgeHeight(seed, i, 0, ra)).toBeCloseTo(ridgeHeight(seed, i, Math.PI * 2, ra), 6);
        expect(ridgeHeight(seed, i, 1.234, ra)).toBe(ridgeHeight(seed, i, 1.234, ra));
      });
    });
  }

  it('haze: more for further rings, at the foot, and in fog or rain; the Ridge lies north-west of the camp', () => {
    expect(hazeAt(2, 0.8, 'clear')).toBeGreaterThan(hazeAt(0, 0.8, 'clear'));
    expect(hazeAt(1, 0, 'clear')).toBeGreaterThan(hazeAt(1, 1, 'clear'));
    expect(hazeAt(1, 1, 'rain')).toBeGreaterThan(hazeAt(1, 1, 'clear'));
    expect(hazeAt(2, 1, 'fog')).toBeGreaterThan(0.95);
    for (const r of [0, 1, 2]) for (const w of ['clear', 'rain', 'storm', 'fog']) {
      const h = hazeAt(r, 0.5, w);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(1);
    }
    expect(Math.sin(ra)).toBeLessThan(0); // -x
    expect(Math.cos(ra)).toBeLessThan(0); // -z
    expect(HORIZON.foot).toBeLessThan(0);
    expect(horizonOn('')).toBe(true);
    expect(horizonOn('?horizon=0')).toBe(false);
  });
});

describe('GFX-HORIZON H2: the sun on the hills', () => {
  it('front light brightens, backlight darkens at a low sun, warmth only from a low sun in front, most on snow', () => {
    const low = [0.995, 0.1, 0].map((v, _i, a) => v / Math.hypot(...a)) as [number, number, number]; // dawn, east (+x)
    const noon = [0.2, 0.98, 0].map((v, _i, a) => v / Math.hypot(...a)) as [number, number, number];
    // band to the west (outward -x): the sun is behind the camera -> front light
    const west = sunOnBand(low[0], low[1], low[2], -1, 0, false);
    const east = sunOnBand(low[0], low[1], low[2], 1, 0, false);
    expect(west.k).toBeGreaterThan(1);
    expect(east.k).toBeLessThan(1);
    expect(west.warm).toBeGreaterThan(0.3);
    expect(east.warm).toBe(0);
    expect(sunOnBand(low[0], low[1], low[2], -1, 0, true).warm).toBeGreaterThan(west.warm);
    // high sun: no warmth, no backlight darkening
    const n = sunOnBand(noon[0], noon[1], noon[2], 1, 0, true);
    expect(n.warm).toBe(0);
    expect(n.k).toBeCloseTo(1, 5);
    // sun below the horizon: nothing
    expect(sunOnBand(1, -0.3, 0, -1, 0, true)).toEqual({ k: 1, warm: 0 });
  });
});
