import { describe, expect, it } from 'vitest';
import {
  canvasSet, CAP_RATE, capTarget, easeSail, FAR_M, FOOT_R, FOOT_SLOPE, HUB_Y, millSite, NEAR_M, POI_CLEAR, ROAD_CLEAR, SAIL_LEN,
  sailTarget, turnCap, VIEW_ID, VILLAGE_CLEAR, windmillOn, type MillEnv,
} from '../client/src/render/windmill-model.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { waterAt } from '../shared/world/water.ts';

function envOf(seed: number): MillEnv {
  const c = createHeightContext(seed, 'moontrail', 2);
  const w = c.world2!;
  return { heightAt: (x, z) => w.heightAt(x, z), roadAt: (x, z) => w.roadAt(x, z), villages: w.villages, poi: w.poi, water: (x, z) => waterAt(c, x, z, 1.3).kind !== 'dry' };
}

/** GFX-WINDMILL: the pure rules (client/src/render/windmill-model.ts has no three import). */
describe('GFX-WINDMILL site', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: on exposed gentle ground near windmill_view, clear of village, roads, water and other places`, () => {
      const env = envOf(seed);
      const s = millSite(env)!;
      expect(s).toBeTruthy();
      const view = env.poi.find((p) => p.id === VIEW_ID)!;
      const d = Math.hypot(s.x - view.x, s.z - view.z);
      expect(d).toBeGreaterThanOrEqual(NEAR_M - 1e-6);
      expect(d).toBeLessThanOrEqual(FAR_M + 1e-6);
      for (const v of env.villages) expect(Math.hypot(v.x - s.x, v.z - s.z)).toBeGreaterThanOrEqual(v.radius + VILLAGE_CLEAR);
      for (const p of env.poi) if (p.id !== VIEW_ID) expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeGreaterThanOrEqual((p.radius ?? 8) + POI_CLEAR);
      expect(env.roadAt(s.x, s.z)).toBeFalsy();
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; expect(env.roadAt(s.x + Math.sin(a) * ROAD_CLEAR, s.z + Math.cos(a) * ROAD_CLEAR)).toBeFalsy(); }
      expect(env.water(s.x, s.z)).toBe(false);
      let lo = Infinity, hi = -Infinity;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; const y = env.heightAt(s.x + Math.sin(a) * FOOT_R, s.z + Math.cos(a) * FOOT_R); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      expect(hi - lo).toBeLessThanOrEqual(FOOT_SLOPE);
      expect(s.y).toBeLessThanOrEqual(env.heightAt(s.x, s.z) + 1e-9); // the plinth never floats
      expect(s.exposure).toBeGreaterThan(0); // stands above its surroundings: «the hilltop wind reaches the mill first»
    });
  }
  it('no view point, no mill', () => {
    const env = { ...envOf(42), poi: [] };
    expect(millSite(env)).toBeNull();
  });
  it('sails clear the ground', () => expect(HUB_Y - SAIL_LEN).toBeGreaterThan(1.8));
});

describe('GFX-WINDMILL motion', () => {
  const rpm = (w: number, weather = 'clear') => (sailTarget(w, weather) * 60) / (Math.PI * 2);
  it('sails turn faster in a stronger wind, at a real mill pace (≈ 5–20 rpm)', () => {
    expect(rpm(0.05)).toBeGreaterThan(4);
    expect(rpm(0.45)).toBeGreaterThan(rpm(0.1));
    expect(rpm(0.45)).toBeLessThan(20);
    expect(rpm(5)).toBeLessThanOrEqual(22); // clamped
  });
  it('in a storm the miller stops the sails and takes the canvas off', () => {
    expect(sailTarget(0.8, 'storm')).toBe(0);
    expect(canvasSet('storm')).toBe(false);
    expect(canvasSet('rain')).toBe(true);
    expect(canvasSet('clear')).toBe(true);
  });
  it('heavy sails spin up and brake over seconds, not at once', () => {
    let v = 0;
    v = easeSail(v, 2, 0.1);
    expect(v).toBeLessThan(0.1);
    for (let i = 0; i < 200; i++) v = easeSail(v, 2, 0.1);
    expect(v).toBeGreaterThan(1.9);
  });
  it('the cap turns the sails into the wind, slowly and the short way', () => {
    // wind blowing toward +x: the sails face -x
    expect(capTarget(1, 0)).toBeCloseTo(-Math.PI / 2, 9);
    expect(capTarget(0, -1)).toBeCloseTo(0, 9);
    expect(turnCap(0, 1, 1)).toBeCloseTo(CAP_RATE, 9);
    expect(turnCap(0, 0.05, 1)).toBe(0.05);
    // across ±π: from 3.0 to -3.0 goes up through π (0.28 rad), not down (5.997 rad)
    expect(turnCap(3.0, -3.0, 1)).toBeGreaterThan(3.0);
  });
  it('?windmill=0 turns it off', () => {
    expect(windmillOn('?gpu=1')).toBe(true);
    expect(windmillOn('?windmill=0')).toBe(false);
  });
});
