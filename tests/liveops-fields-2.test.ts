import { describe, expect, it } from 'vitest';
import {
  fieldLayout, fieldPoint, FLOWER_SHARE, insideField, STOOK_ACROSS, STOOK_ALONG, STOOK_MARGIN, stookSpots, type Field, type FieldEnv,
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

/** GFX-FIELDS-2: stooks on the reaped stubble (client/src/render/fields-model.ts has no three import). */
describe('GFX-FIELDS-2 stooks', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: stooks stand in rows inside stubble fields only, clear of the headland`, () => {
      const env = envOf(seed);
      const fs = fieldLayout(env, seed, millSite(env as never));
      const ks = stookSpots(fs, seed);
      const stubble = fs.filter((f) => f.crop === 'stubble');
      expect(stubble.length).toBeGreaterThan(0);
      expect(ks.length).toBeGreaterThan(6); // the nearest stubble field always keeps its stooks
      for (const k of ks) {
        const home = fs.filter((f) => insideField(f, k.x, k.z));
        expect(home.length).toBe(1);
        expect(home[0]!.crop).toBe('stubble');
        expect(insideField(home[0]!, k.x, k.z, -(STOOK_MARGIN - 1))).toBe(true);
        expect(k.s).toBeGreaterThan(0.8);
        expect(k.s).toBeLessThan(1.2);
        expect(Math.abs(k.lean)).toBeLessThan(0.1);
      }
      // set by hand in rows, never piled on one another
      for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
        expect(Math.hypot(ks[i]!.x - ks[j]!.x, ks[i]!.z - ks[j]!.z)).toBeGreaterThan(Math.min(STOOK_ALONG, STOOK_ACROSS) - 1.3);
      }
    });
  }
  it('the nearest stubble field is always stooked; no stooks without stubble; deterministic', () => {
    const f = (crop: Field['crop'], x: number): Field => ({ x, z: 0, yaw: 0.3, len: 34, wid: 16, crop });
    expect(stookSpots([f('wheat', 0), f('plough', 50)], 1)).toEqual([]);
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const ks = stookSpots([f('wheat', 0), f('stubble', 50)], seed);
      expect(ks.length).toBeGreaterThan(6);
      expect(ks.every((k) => insideField(f('stubble', 50), k.x, k.z))).toBe(true);
      expect(stookSpots([f('wheat', 0), f('stubble', 50)], seed)).toEqual(ks);
    }
    // rows: along the field the spots fall on a ~STOOK_ALONG rhythm
    const one = f('stubble', 0);
    const us = stookSpots([one], 9).map((k) => { const ax = Math.sin(one.yaw), az = Math.cos(one.yaw); return k.x * ax + k.z * az; }).sort((a, b) => a - b);
    expect(us[us.length - 1]! - us[0]!).toBeGreaterThan(one.len - 2 * STOOK_MARGIN - STOOK_ALONG);
    expect(fieldPoint(one, 0, 0)).toEqual({ x: 0, z: 0 });
  });
  it('weeds stay a sprinkle, not a flower bed', () => {
    expect(FLOWER_SHARE).toBeGreaterThan(0.02);
    expect(FLOWER_SHARE).toBeLessThan(0.15);
  });
});
