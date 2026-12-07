/**
 * WORLD T-33 T33b — v2 land fauna checked against the region packs (data/regions/*.json): every Moontrail land kind a
 * pack lists by day lives in that region in v2 (forest rabbits and ridge deer were missing); Florida-only kinds of the
 * lighthouse pack never appear in Moontrail; the resource mix keeps its per-region identity (the packs' near-identical
 * tree / fiber / stone mixes are not adopted: docs/world/T33-REGION-MIX.md).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { regionAt, spawnWorld2Animals, type World2Ctx } from '../shared/world2-spawn.ts';
import { REGION_PACKS } from '../shared/world/region-packs.ts';
import ANIMALS from '../data/animals.json';

const ctxFor = (seed: number): World2Ctx => {
  const t = createHeightContext(seed, 'moontrail', 2);
  const g = createGame({ seed, worldV: 2 } as never);
  return { seed, mapId: 'moontrail', heightAt: t.heightAt, camp: t.camp, lake: t.lake, villages: g.state.villages.map((v) => ({ center: v.center, radius: v.radius })) };
};

describe('T-33 T33b region fauna', () => {
  const land = new Set<string>((ANIMALS as unknown as { moontrail: { land: string[] } }).moontrail.land);
  for (const seed of [7, 20260412, 99991]) {
    it(`seed ${seed}: every Moontrail land kind of a pack lives in its region; no Florida kinds`, () => {
      const animals = spawnWorld2Animals(ctxFor(seed)).filter((a) => a.anim !== 'fly');
      const by = new Map<string, Set<string>>();
      for (const a of animals) {
        expect(land.has(a.kind) || a.kind === 'fish' || a.kind === 'bird' || a.kind === 'crocodile', a.kind).toBe(true);
        const r = regionAt(a.x, a.z);
        if (!by.has(r)) by.set(r, new Set());
        by.get(r)!.add(a.kind);
      }
      for (const pack of REGION_PACKS) {
        if (pack.id === 'lake') continue; // the lake region is small (~15 cells): its herds are too few to show every kind on every seed
        const want = pack.faunaWeights.day.filter((f) => f.habitat === 'land' && land.has(f.id)).map((f) => f.id);
        for (const k of want) expect(by.get(pack.id)?.has(k), `${pack.id} has ${k}`).toBe(true);
      }
    });
  }
});
