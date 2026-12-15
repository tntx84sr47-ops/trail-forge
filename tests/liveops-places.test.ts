import { describe, expect, it } from 'vitest';
import { leadLandmarkKeep, nearestHit, PIER_CLEAR, PLACES, placeSpots, placesOn, REACH_M, VILLAGE_CLEAR, type PlaceEnv } from '../client/src/render/places-model.ts';
import { regionFinds } from '../shared/world/region-packs.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { waterAt } from '../shared/world/water.ts';
import { piers } from '../shared/world/docks.ts';
import worldMap from '../data/world-map.json';
import { fieldLayout, insideField, type Field } from '../client/src/render/fields-model.ts';
import { millSite } from '../client/src/render/windmill-model.ts';

const meadow: { fields: Field[]; mill: { x: number; z: number } | null } = { fields: [], mill: null };
function envOf(seed: number, mapId: 'moontrail' | 'florida' = 'moontrail'): PlaceEnv {
  const c = createHeightContext(seed, mapId, 2);
  const w = c.world2!;
  const lakeside = w.villages.find((v) => v.id === 'lakeside')!;
  const state = { villages: [{ id: 'lakeside', center: { x: lakeside.x, z: lakeside.z } }], camp: { x: worldMap.camp.x, z: worldMap.camp.z } };
  const env: PlaceEnv = {
    heightAt: (x, z) => w.heightAt(x, z), roadAt: (x, z) => w.roadAt(x, z), water: (x, z) => waterAt(c, x, z, 1.3).kind !== 'dry',
    villages: w.villages, poi: w.poi, lake: c.lake, piers: piers(state as never, c) ?? [],
    keep: mapId === 'moontrail' ? leadLandmarkKeep(regionFinds(c), (worldMap as unknown as { dungeonEntrances: { id: string; x: number; z: number }[] }).dungeonEntrances) : [],
  };
  // the same Meadow rules as render/places.ts: crops and the windmill stay clear
  meadow.mill = millSite(env);
  meadow.fields = fieldLayout({ ...env, regionAt: (x, z) => w.regionAt(x, z) }, seed, meadow.mill);
  env.blocked = (x, z) => (!!meadow.mill && Math.hypot(x - meadow.mill.x, z - meadow.mill.z) < 14) || meadow.fields.some((f) => insideField(f, x, z, 1));
  return env;
}

/** GFX-PLACES L1 (client/src/render/places-model.ts has no three import). */
describe('GFX-PLACES L1–L4: every discovery on both maps', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: all 29 Moontrail discoveries get their landmark on free dry ground`, () => {
      const env = envOf(seed);
      expect(env.piers!.length).toBe(2); // WORLD's ferry piers are in the test, kept clear
      const ss = placeSpots(env, 'moontrail');
      expect(ss.length).toBe(29);
      expect(env.keep!.length).toBeGreaterThan(10);
      expect(ss.map((s) => s.id).sort()).toEqual(PLACES.filter((d) => d.mapId === 'moontrail').map((d) => d.id).sort());
      for (const s of ss) {
        const def = PLACES.find((d) => d.id === s.id)!;
        expect(env.roadAt(s.x, s.z)).toBeFalsy();
        expect(env.water(s.x, s.z)).toBe(false);
        for (const v of env.villages) expect(Math.hypot(v.x - s.x, v.z - s.z)).toBeGreaterThanOrEqual(v.radius + def.foot + VILLAGE_CLEAR - 1e-6);
        for (const p of env.piers!) for (let t = 0; t <= 1; t += 0.05) {
          expect(Math.hypot(p.shore.x + (p.moor.x - p.shore.x) * t - s.x, p.shore.z + (p.moor.z - p.shore.z) * t - s.z)).toBeGreaterThan(PIER_CLEAR + def.foot - 0.5);
        }
        // the discovery is still where its landmark is: at most 18 m off, or on the shore in front of it for a jetty
        const p = env.poi.find((q) => q.id === s.id)!;
        expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeLessThan(def.water === 'reach' ? 52 : 19);
        for (const o of ss) if (o !== s) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThan(4);
        for (const f of meadow.fields) expect(insideField(f, s.x, s.z, 1)).toBe(false);
        for (const k of env.keep!) expect(Math.hypot(k.x - s.x, k.z - s.z)).toBeGreaterThanOrEqual(k.r + def.foot - 1e-6); // LEAD's landmarks, find markers
        if (meadow.mill) expect(Math.hypot(s.x - meadow.mill.x, s.z - meadow.mill.z)).toBeGreaterThan(14);
      }
      // the fisher jetty reaches into the lake and faces it; lake-facing places turn toward water or the lake
      const jetty = ss.find((s) => s.id === 'fisher_jetty')!;
      expect(jetty.reach).toBe(true);
      expect(jetty.water!.d).toBeLessThanOrEqual(REACH_M);
      expect(env.water(jetty.x + Math.sin(jetty.yaw) * 9, jetty.z + Math.cos(jetty.yaw) * 9)).toBe(true);
      const bench = ss.find((s) => s.id === 'lake_view')!;
      const toLake = Math.atan2(env.lake!.x - bench.x, env.lake!.z - bench.z);
      expect(Math.abs(Math.atan2(Math.sin(bench.yaw - toLake), Math.cos(bench.yaw - toLake)))).toBeLessThan(0.3);
    });
  }
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: the six Warm Coast places stand on a Florida world (L4), facing east when no water is near`, () => {
      const env = envOf(seed, 'florida');
      const ss = placeSpots(env, 'florida');
      expect(ss.map((s) => s.id).sort()).toEqual(['karst_window', 'mangrove_window', 'old_buoy', 'rosa_bird_hide', 'salt_grass', 'shell_beach']);
      for (const s of ss) {
        const def = PLACES.find((d) => d.id === s.id)!;
        expect(def.mapId).toBe('florida');
        expect(env.roadAt(s.x, s.z)).toBeFalsy();
        expect(env.water(s.x, s.z)).toBe(false);
        for (const v of env.villages) expect(Math.hypot(v.x - s.x, v.z - s.z)).toBeGreaterThanOrEqual(v.radius + def.foot + VILLAGE_CLEAR - 1e-6);
        if (def.faceElse !== undefined && !s.water) expect(s.yaw).toBeCloseTo(def.faceElse, 9);
      }
    });
  }
  it('deterministic, map-bound, and ?places=0 is off', () => {
    expect(placeSpots(envOf(42), 'moontrail')).toEqual(placeSpots(envOf(42), 'moontrail'));
    expect(placeSpots(envOf(42, 'florida'), 'florida').filter((s) => PLACES.find((d) => d.id === s.id)!.mapId !== 'florida')).toEqual([]);
    const sun = placeSpots(envOf(1), 'moontrail').find((s) => s.id === 'sunset_rock')!;
    expect(sun.yaw).toBeCloseTo(-Math.PI / 2, 9); // the sunset rock looks west
    expect(placesOn('?gpu=1')).toBe(true);
    expect(placesOn('?places=0')).toBe(false);
  });
  it('nearestHit finds the closest hit in any direction', () => {
    const h = nearestHit(0, 0, 30, (x) => x > 10)!;
    expect(h.d).toBeGreaterThanOrEqual(10);
    expect(h.d).toBeLessThanOrEqual(12);
    expect(Math.abs(h.yaw - Math.PI / 2)).toBeLessThan(0.3);
    expect(nearestHit(0, 0, 5, () => false)).toBeNull();
  });
});
