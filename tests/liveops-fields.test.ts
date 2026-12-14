import { describe, expect, it } from 'vitest';
import {
  CROP_COL, CROP_H, cropOf, CROPS, fieldLayout, fieldPoint, fieldsOn, insideField, MAX_FIELDS, MAX_RELIEF, MILL_CLEAR, POI_CLEAR,
  REGION, RING_IN, RING_OUT, VILLAGE_ID, type FieldEnv,
} from '../client/src/render/fields-model.ts';
import { millSite } from '../client/src/render/windmill-model.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { waterAt } from '../shared/world/water.ts';

function envOf(seed: number): FieldEnv {
  const c = createHeightContext(seed, 'moontrail', 2);
  const w = c.world2!;
  return {
    heightAt: (x, z) => w.heightAt(x, z), roadAt: (x, z) => w.roadAt(x, z), regionAt: (x, z) => w.regionAt(x, z),
    water: (x, z) => waterAt(c, x, z, 1.3).kind !== 'dry', villages: w.villages, poi: w.poi,
  };
}

/** GFX-FIELDS: placement on real Moontrail v2 worlds (client/src/render/fields-model.ts has no three import). */
describe('GFX-FIELDS layout', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: a patchwork round the Meadow village, every rule kept`, () => {
      const env = envOf(seed);
      const mill = millSite(env as never);
      const fs = fieldLayout(env, seed, mill);
      expect(fs.length).toBeGreaterThan(8);
      expect(fs.length).toBeLessThanOrEqual(MAX_FIELDS);
      const v = env.villages.find((q) => q.id === VILLAGE_ID)!;
      for (const f of fs) {
        let lo = Infinity, hi = -Infinity;
        for (let u = -f.len / 2; u <= f.len / 2; u += 2.5) for (let w = -f.wid / 2; w <= f.wid / 2; w += 2.5) {
          const p = fieldPoint(f, u, w);
          const d = Math.hypot(p.x - v.x, p.z - v.z);
          expect(d).toBeGreaterThanOrEqual(v.radius + RING_IN - 3); // stables and paddocks stay grass
          expect(d).toBeLessThanOrEqual(v.radius + RING_OUT + 3);
          expect(env.regionAt(p.x, p.z).id).toBe(REGION);
          expect(env.water(p.x, p.z)).toBe(false);
          if (mill) expect(Math.hypot(p.x - mill.x, p.z - mill.z)).toBeGreaterThan(MILL_CLEAR - 3);
          for (const q of env.poi) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan((q.radius ?? 8) + POI_CLEAR - 3);
          const y = env.heightAt(p.x, p.z); lo = Math.min(lo, y); hi = Math.max(hi, y);
        }
        expect(hi - lo).toBeLessThanOrEqual(MAX_RELIEF + 0.5);
        expect(env.roadAt(f.x, f.z)).toBeFalsy();
      }
      // no two fields overlap
      for (const a of fs) for (const b of fs) if (a !== b) expect(insideField(a, b.x, b.z)).toBe(false);
      // a mix of crops, and they surround the village (not all on one side)
      expect(new Set(fs.map((f) => f.crop)).size).toBeGreaterThanOrEqual(3);
      const quads = new Set(fs.map((f) => `${Math.sign(f.x - v.x)}${Math.sign(f.z - v.z)}`));
      expect(quads.size).toBeGreaterThanOrEqual(2);
    });
  }
  it('fields line up with the track from the village to the mill', () => {
    const env = envOf(42);
    const mill = millSite(env as never)!;
    const v = env.villages.find((q) => q.id === VILLAGE_ID)!;
    const yaw = Math.atan2(mill.x - v.x, mill.z - v.z);
    for (const f of fieldLayout(env, 42, mill)) expect(f.yaw).toBeCloseTo(yaw, 9);
  });
  it('deterministic per seed; nothing without the Meadow village', () => {
    expect(fieldLayout(envOf(42), 42, null)).toEqual(fieldLayout(envOf(42), 42, null));
    expect(fieldLayout({ ...envOf(42), villages: [] }, 42, null)).toEqual([]);
  });
});

describe('GFX-FIELDS crops', () => {
  it('crop mix covers all five kinds with wheat the most common', () => {
    const n: Record<string, number> = {};
    for (let i = 0; i < 1000; i++) { const c = cropOf(i / 1000); n[c] = (n[c] ?? 0) + 1; }
    for (const c of CROPS) expect(n[c]).toBeGreaterThan(50);
    expect(n.wheat).toBeGreaterThan(n.barley!);
  });
  it('heights and colours are plausible: wheat tallest and golden, oats green, plough dark and flat', () => {
    expect(CROP_H.wheat).toBeGreaterThan(CROP_H.barley);
    expect(CROP_H.plough).toBeLessThan(0.1);
    const [r, g, b] = CROP_COL.wheat; expect(r).toBeGreaterThan(g); expect(g).toBeGreaterThan(b);
    expect(CROP_COL.oats[1]).toBeGreaterThan(CROP_COL.oats[0]);
    expect(Math.max(...CROP_COL.plough)).toBeLessThan(0.15);
  });
  it('insideField / fieldPoint agree', () => {
    const f = { x: 10, z: -5, yaw: 0.7, len: 30, wid: 12, crop: 'wheat' as const };
    const p = fieldPoint(f, 14, 5.5);
    expect(insideField(f, p.x, p.z)).toBe(true);
    const q = fieldPoint(f, 16, 0);
    expect(insideField(f, q.x, q.z)).toBe(false);
    expect(insideField(f, q.x, q.z, 1.5)).toBe(true);
  });
  it('?fields=0 turns them off', () => {
    expect(fieldsOn('?gpu=1')).toBe(true);
    expect(fieldsOn('?fields=0')).toBe(false);
  });
});
