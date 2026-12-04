import { describe, it, expect } from 'vitest';
import quests from '../data/quests.json';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { questSites } from '../shared/quest-sites.ts';
import { POI_DISCOVER_RADIUS, poiKey, updatePoiDiscovery } from '../shared/travel.ts';
import { WORLD_MAP } from '../shared/world/map-data.ts';
import { regionAt, spawnWorld2Resources, type World2Ctx } from '../shared/world2-spawn.ts';

/** T-36 W2/W3: every quest location exists in world v2, places are discovered by walking (v2 only), resources follow the region table. */
const SEEDS = [7, 20260412, 99991];
const signals = [...new Set((JSON.stringify(quests).match(/"signal":"[^"]+"/g) ?? []).map((s) => s.slice(10, -1)))];

describe('world2 W2 — quest signals have v2 sites', () => {
  const sites = questSites(2);
  // lanterns with a `space` stand inside a dungeon space (lantern:lake = the flooded shrine under the lake): reached via W8 spaces
  const inSpace = new Set(WORLD_MAP.lanterns.filter((l) => l.space).map((l) => `lantern:${l.id}`));
  for (const seed of SEEDS) {
    it(`seed ${seed}: poi/lantern/find sites exist, inside the world and above water`, () => {
      const t = createHeightContext(seed, 'moontrail', 2);
      const b = WORLD_MAP.coordinateSystem.bounds;
      for (const sig of signals.filter((s) => /^(poi|lantern|find):/.test(s))) {
        const own = sites.filter((s) => s.signal === sig);
        expect(own.length, sig).toBeGreaterThan(0);
        for (const s of own) {
          expect(s.x > b.minX && s.x < b.maxX && s.z > b.minZ && s.z < b.maxZ, `${sig} in bounds`).toBe(true);
          if (!inSpace.has(sig)) expect(t.heightAt(s.x, s.z), `${sig} dry`).toBeGreaterThan(t.waterLevel);
        }
      }
    });
  }
  it('enter:* names a map village, boss:* names a map boss arena', () => {
    const villages = new Set(WORLD_MAP.villages.map((v) => v.id));
    const arenas = new Set(WORLD_MAP.bossArenas.map((a) => a.id));
    for (const s of signals) {
      if (s.startsWith('enter:')) expect(villages.has(s.slice(6)), s).toBe(true);
      if (s.startsWith('boss:')) expect(arenas.has(s.slice(5)), s).toBe(true);
    }
  });
});

describe('world2 W3 — places are found by walking', () => {
  const poi = WORLD_MAP.poi.find((p) => p.id === 'moon_grotto')!;
  it('v2: walking up to a place marks it found once', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    g.state.player.position.x = poi.x + POI_DISCOVER_RADIUS * 0.5;
    g.state.player.position.z = poi.z;
    expect(updatePoiDiscovery(g.state)).toContain('moon_grotto');
    expect(g.state.discovered).toContain(poiKey('moon_grotto'));
    expect(updatePoiDiscovery(g.state)).not.toContain('moon_grotto');
  });
  it('v2: far away finds nothing; story-anchored places are never pre-marked', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    g.state.player.position.x = 5000;
    g.state.player.position.z = 5000;
    expect(updatePoiDiscovery(g.state)).toEqual([]);
    for (const p of WORLD_MAP.poi.filter((q) => q.dynamicAnchor)) {
      g.state.player.position.x = p.x;
      g.state.player.position.z = p.z;
      expect(updatePoiDiscovery(g.state)).not.toContain(p.id);
    }
  });
  it('v1 never gets poi:* marks', () => {
    const g = createGame({ seed: 7 } as never);
    g.state.player.position.x = poi.x;
    g.state.player.position.z = poi.z;
    expect(updatePoiDiscovery(g.state)).toEqual([]);
    expect((g.state.discovered ?? []).some((k) => k.startsWith('poi:'))).toBe(false);
  });
});

describe('world2 W2 — resource mix per region', () => {
  const MIX: Record<string, Record<string, number>> = {
    lake: { fiber: 4, tree: 2, stone: 1, scrap: 0.6 },
    forest: { tree: 7, fiber: 2, stone: 1, scrap: 0.4 },
    meadow: { fiber: 5, tree: 1.2, stone: 1, scrap: 1 },
    ridge: { stone: 6, scrap: 1.6, tree: 1 },
  };
  for (const seed of SEEDS) {
    it(`seed ${seed}: each region's dominant kind is within 15% of its table share`, () => {
      const t = createHeightContext(seed, 'moontrail', 2);
      const g = createGame({ seed, worldV: 2 } as never);
      const ctx: World2Ctx = { seed, mapId: 'moontrail', heightAt: t.heightAt, camp: t.camp, lake: t.lake, villages: g.state.villages.map((v) => ({ center: v.center, radius: v.radius })) };
      const res = spawnWorld2Resources(ctx);
      const by: Record<string, Record<string, number>> = {};
      for (const r of res) {
        const reg = regionAt(r.x, r.z);
        (by[reg] ??= {})[r.kind] = (by[reg]![r.kind] ?? 0) + 1;
      }
      for (const [reg, mix] of Object.entries(MIX)) {
        const counts = by[reg] ?? {};
        const n = Object.values(counts).reduce((a, b) => a + b, 0);
        expect(n, reg).toBeGreaterThan(20);
        const total = Object.values(mix).reduce((a, b) => a + b, 0);
        const top = Object.keys(mix).sort((a, b) => mix[b]! - mix[a]!)[0]!;
        expect(Math.abs((counts[top] ?? 0) / n - mix[top]! / total), `${reg}/${top}`).toBeLessThan(0.15);
      }
    });
  }
});
