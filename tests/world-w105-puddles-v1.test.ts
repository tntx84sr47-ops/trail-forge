/**
 * WORLD W105 PUDDLES-V1 — puddles on the family's v1 world (client/src/render/world2/puddles-model.ts puddleSitesV1):
 * in low flat hollows round the camp (≤ 14) and inside the villages (≤ 5 each), never in the lake or the camp fire,
 * spaced, the same for the same seed.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { PUDDLE, PUDDLE_V1, puddleSitesV1 } from '../client/src/render/world2/puddles-model.ts';

describe('W105 puddles on v1', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: camp and village hollows, dry ground, spaced, deterministic`, () => {
      const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
      g.tick(0.1);
      const vs = g.state.villages.map((v) => ({ x: v.center.x, z: v.center.z, r: v.radius }));
      const c = createHeightContext(seed, 'moontrail', 1);
      const s = puddleSitesV1(c, seed, vs);
      expect(s.length).toBeGreaterThan(10);
      expect(s.length).toBeLessThanOrEqual(PUDDLE_V1.camp + PUDDLE_V1.village * vs.length);
      const nearCamp = s.filter((p) => Math.hypot(p.x - c.camp.x, p.z - c.camp.z) <= PUDDLE_V1.campR + PUDDLE_V1.gridM).length;
      expect(nearCamp).toBeGreaterThan(5);
      expect(nearCamp).toBeLessThanOrEqual(PUDDLE_V1.camp + PUDDLE_V1.village);
      for (const p of s) {
        expect(p.y).toBeGreaterThanOrEqual(c.waterLevel + PUDDLE_V1.aboveWaterM);
        expect(Math.hypot(p.x - c.camp.x, p.z - c.camp.z)).toBeGreaterThanOrEqual(4);
        const inArea = Math.hypot(p.x - c.camp.x, p.z - c.camp.z) <= PUDDLE_V1.campR + PUDDLE_V1.gridM || vs.some((v) => Math.hypot(p.x - v.x, p.z - v.z) <= v.r + PUDDLE_V1.gridM);
        expect(inArea).toBe(true);
      }
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) expect(Math.hypot(s[i]!.x - s[j]!.x, s[i]!.z - s[j]!.z)).toBeGreaterThanOrEqual(PUDDLE.spacingM - 1e-6);
      expect(puddleSitesV1(createHeightContext(seed, 'moontrail', 1), seed, vs).map((p) => [p.x, p.z])).toEqual(s.map((p) => [p.x, p.z]));
    });
  }
});
