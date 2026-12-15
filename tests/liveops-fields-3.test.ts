import { describe, expect, it } from 'vitest';
import {
  cropAt, fieldLayout, TRAMPLE_MAX, TRAMPLE_R, TRAMPLE_RECOVER_S, TRAMPLE_RES, TrampleMask, insideField, type Field, type FieldEnv,
} from '../client/src/render/fields-model.ts';
import { millSite } from '../client/src/render/windmill-model.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { waterAt } from '../shared/world/water.ts';

const F = (crop: Field['crop'], x: number, z = 0): Field => ({ x, z, yaw: 0.4, len: 30, wid: 14, crop });

/** GFX-FIELDS-3: the trample mask (client/src/render/fields-model.ts has no three import). */
describe('GFX-FIELDS-3 trampled trails', () => {
  it('only standing crops can be trampled', () => {
    const fs = [F('wheat', 0), F('stubble', 60), F('plough', 120), F('oats', 180)];
    expect(cropAt(fs, 0, 0)?.crop).toBe('wheat');
    expect(cropAt(fs, 180, 0)?.crop).toBe('oats');
    expect(cropAt(fs, 60, 0)).toBeNull();
    expect(cropAt(fs, 120, 0)).toBeNull();
    expect(cropAt(fs, 0, 40)).toBeNull();
  });
  it('a stamp flattens a soft disc, the crop round it stays standing', () => {
    const m = new TrampleMask([F('wheat', 0)]);
    expect(m.trampled).toBe(false);
    expect(m.stamp(1, 2)).toBe(true);
    expect(m.trampled).toBe(true);
    expect(m.at(1, 2)).toBeGreaterThan(0.9);
    expect(m.at(1 + TRAMPLE_R * 2.5, 2)).toBe(0);
    expect(m.at(1 + TRAMPLE_R, 2)).toBeLessThan(m.at(1, 2)); // soft edge
    expect(m.stamp(1, 2)).toBe(false); // already flat
    expect(m.stamp(5000, 5000)).toBe(false); // off the mask
  });
  it('the crop stands up again over TRAMPLE_RECOVER_S, and the work stops when it has', () => {
    const m = new TrampleMask([F('barley', 0)]);
    for (let x = -10; x <= 10; x += 0.3) m.stamp(x, 0);
    expect(m.at(0, 0)).toBeGreaterThan(0.9);
    let t = 0;
    while (t < TRAMPLE_RECOVER_S * 0.5) { m.recover(1); t += 1; }
    expect(m.at(0, 0)).toBeGreaterThan(0.35);
    expect(m.at(0, 0)).toBeLessThan(0.65);
    while (t < TRAMPLE_RECOVER_S + 2) { m.recover(1); t += 1; }
    expect(m.at(0, 0)).toBe(0);
    expect(m.trampled).toBe(false);
    expect(m.recover(1)).toBe(false);
    expect(m.data.every((v) => v === 0)).toBe(true);
  });
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: the mask covers every standing crop of the real layout within its texel budget`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const w = c.world2!;
      const env: FieldEnv = {
        heightAt: (x, z) => w.heightAt(x, z), roadAt: (x, z) => w.roadAt(x, z), regionAt: (x, z) => w.regionAt(x, z),
        water: (x, z) => waterAt(c, x, z, 1.3).kind !== 'dry', villages: w.villages, poi: w.poi,
      };
      const fs = fieldLayout(env, seed, millSite(env as never));
      const m = new TrampleMask(fs);
      expect(m.n).toBeLessThanOrEqual(TRAMPLE_MAX);
      expect(m.res).toBeGreaterThanOrEqual(TRAMPLE_RES);
      expect(m.res).toBeLessThan(0.75); // a lane is still a lane
      expect(m.data.length).toBeLessThanOrEqual(TRAMPLE_MAX * TRAMPLE_MAX);
      for (const f of fs.filter((q) => cropAt([q], q.x, q.z))) {
        expect(insideField(f, f.x, f.z)).toBe(true);
        expect(m.stamp(f.x, f.z)).toBe(true);
        expect(m.at(f.x, f.z)).toBeGreaterThan(0.9);
      }
    });
  }
});
