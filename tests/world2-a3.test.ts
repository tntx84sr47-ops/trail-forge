import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { questSites } from '../shared/quest-sites.ts';
import { villageBlueprints } from '../shared/villages/seed.ts';
import { PREDATOR_SAFE_GAP, regionAt, spawnWorld2Animals, spawnWorld2Resources, type World2Ctx } from '../shared/world2-spawn.ts';
import { V1_PROVIDER } from '../shared/combat/spawn-provider.ts';
import { WORLD2_SPAWN_PROVIDER } from '../shared/world/spawn-provider-v2.ts';
import { WORLD_MAP } from '../shared/world/map-data.ts';
import { regionAt as polygonRegionAt } from '../shared/world/regions.ts';

/** T-36 A3: v2 gameplay positions come from the map: spawn by region polygons and fauna zones, quest sites, villages. */
const SEEDS = [7, 20260412, 99991];

const ctxFor = (seed: number): World2Ctx => {
  const t = createHeightContext(seed, 'moontrail', 2);
  const g = createGame({ seed, worldV: 2 } as never);
  return { seed, mapId: 'moontrail', heightAt: t.heightAt, camp: t.camp, lake: t.lake, villages: g.state.villages.map((v) => ({ center: v.center, radius: v.radius })) };
};

describe('world2 A3 — spawn by the map', () => {
  for (const seed of SEEDS) {
    const ctx = ctxFor(seed);
    const w = createHeightContext(seed, 'moontrail', 2).world2!;
    const res = spawnWorld2Resources(ctx);
    const animals = spawnWorld2Animals(ctx).filter((a) => a.anim !== 'fly');

    it(`seed ${seed}: regions are the authored polygons; nothing on a trail or in a river`, () => {
      for (const r of res.slice(0, 400)) {
        const h = polygonRegionAt(r.x, r.z);
        expect(regionAt(r.x, r.z)).toBe(h.inside ? h.id : 'wild');
      }
      for (const r of [...res, ...animals]) {
        const rd = w.roadAt(r.x, r.z);
        if (rd) expect(rd.d).toBeGreaterThanOrEqual(rd.road.halfWidth + 1.5);
        const rv = w.riverAt(r.x, r.z);
        if (rv) expect(rv.d).toBeGreaterThanOrEqual(rv.river.width / 2 + 2);
      }
    });

    it(`seed ${seed}: every fauna zone has animals, predators keep away from camp and villages`, () => {
      for (const z of w.spawnZones) {
        const here = animals.filter((a) => Math.hypot(a.x - z.x, a.z - z.z) <= z.radius);
        expect(here.length, z.id).toBeGreaterThan(0);
      }
      for (const a of animals.filter((a) => a.kind === 'wolf' || a.kind === 'boar')) {
        for (const s of w.safeZones) expect(Math.hypot(a.x - s.x, a.z - s.z)).toBeGreaterThanOrEqual(s.radius + PREDATOR_SAFE_GAP);
      }
    });
  }
});

describe('world2 A3 — combat spawn provider', () => {
  it('v1 worlds get exactly the v1 provider positions', () => {
    const st = createGame({ seed: 7 } as never).state;
    expect(WORLD2_SPAWN_PROVIDER.zones(st)).toEqual(V1_PROVIDER.zones(st));
    expect(WORLD2_SPAWN_PROVIDER.arenas(st)).toEqual(V1_PROVIDER.arenas(st));
    expect(WORLD2_SPAWN_PROVIDER.nests(st)).toEqual(V1_PROVIDER.nests(st));
  });

  for (const seed of SEEDS) {
    it(`seed ${seed}: v2 zones, surface arenas and nests stand on dry ground off the trails, near the authored spot`, () => {
      const st = createGame({ seed, worldV: 2 } as never).state;
      const c = createHeightContext(seed, st.mapId, 2);
      const w = c.world2!;
      const surface = WORLD2_SPAWN_PROVIDER.arenas(st).filter((a) => !(a as { space?: string }).space || (a as { space?: string }).space === 'surface');
      const all = [...WORLD2_SPAWN_PROVIDER.zones(st), ...surface, ...WORLD2_SPAWN_PROVIDER.nests(st)];
      const v1 = [...V1_PROVIDER.zones(st), ...V1_PROVIDER.arenas(st), ...V1_PROVIDER.nests(st)];
      for (const p of all) {
        expect(c.heightAt(p.x, p.z), p.id).toBeGreaterThanOrEqual(c.waterLevel + 0.6);
        const rd = w.roadAt(p.x, p.z);
        if (rd) expect(rd.d, p.id).toBeGreaterThanOrEqual(rd.road.halfWidth + 1);
        const o = v1.find((q) => q.id === p.id)!;
        expect(Math.hypot(p.x - o.x, p.z - o.z), p.id).toBeLessThanOrEqual(60);
      }
      expect(WORLD2_SPAWN_PROVIDER.zones(st).map((z) => z.id)).toEqual(V1_PROVIDER.zones(st).map((z) => z.id));
    });
  }
});

describe('world2 A3 — quest sites and villages from the map', () => {
  it('v2 POI sites are the world-map positions', () => {
    for (const s of questSites(2)) {
      const p = WORLD_MAP.poi.find((q) => q.id === s.id);
      if (p) expect([s.x, s.z]).toEqual([p.x, p.z]);
    }
  });

  for (const seed of SEEDS) {
    it(`seed ${seed}: every v2 quest site you walk to is dry and close to a trail`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const w = c.world2!;
      for (const s of questSites(2)) {
        const lantern = WORLD_MAP.lanterns.find((l) => `lantern_${l.id}` === s.id);
        if (lantern?.space) continue; // inside a dungeon space (flooded shrine, root caves, moon glade)
        expect(c.heightAt(s.x, s.z), s.id).toBeGreaterThan(c.waterLevel + 0.5);
        const near = w.nearestNode(s.x, s.z);
        expect(Math.hypot(near.x - s.x, near.z - s.z), s.id).toBeLessThan(260);
      }
    });
  }

  it('v1 quest sites are unchanged (scaled toward the camp)', () => {
    const m = questSites(1).find((s) => s.id === 'crew_mark_0')!;
    expect(m.x).toBeCloseTo(180 * 0.28 - 34 * 1.6);
    expect(m.z).toBeCloseTo(-120 * 0.28 + 22 * 1.6);
  });

  it('v2 villages stand at the world-map centres, on dry level ground', () => {
    const bps = villageBlueprints({ x: 0, z: 0 }, { x: 180, z: -120 }, 2);
    for (const v of WORLD_MAP.villages) {
      const b = bps.find((q) => q.id === v.id);
      if (b) expect([b.cx, b.cz]).toEqual(v.centre);
    }
    for (const seed of SEEDS) {
      const g = createGame({ seed, worldV: 2 } as never);
      const c = createHeightContext(seed, g.state.mapId, 2);
      for (const v of g.state.villages) {
        const m = WORLD_MAP.villages.find((q) => q.id === v.id);
        if (!m) continue;
        expect([v.center.x, v.center.z]).toEqual(m.centre);
        expect(c.heightAt(v.center.x, v.center.z)).toBeGreaterThan(c.waterLevel + 1);
      }
    }
  });
});
