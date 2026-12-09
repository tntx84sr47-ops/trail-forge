import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { BALANCE } from '../shared/balance.ts';
import { divingStone, onDivingStone } from '../shared/world/diving-stone.ts';
import { waterAt } from '../shared/world/water.ts';

/** W63 (S-c6f903c): a flat diving stone on the bank of the swimming hole — stand on it, step off the lip into deep water. */
const SWIM = BALANCE.swim.swimDepth;

describe('W63 diving stone', () => {
  for (const seed of [7, 42, 99991]) {
    it(`seed ${seed}: from the dry bank out to the deep water, the same spot on every seed`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const s = divingStone(c.world2)!;
      expect(s).toBeTruthy();
      expect(divingStone(c.world2)).toBe(s); // cached per model
      expect(Math.hypot(s.dx, s.dz)).toBeCloseTo(1);
      // one metre past the lip is swim water
      expect(waterAt(c, s.lipX + s.dx, s.lipZ + s.dz, SWIM).kind).toBe('deep');
      // the bank end lies on dry land
      const bx = s.x - (s.dx * s.len) / 2;
      const bz = s.z - (s.dz * s.len) / 2;
      expect(waterAt(c, bx, bz, SWIM).kind).toBe('dry');
      // the top is a small step above the river surface
      const surface = waterAt(c, c.world2!.pool!.x, c.world2!.pool!.z, SWIM).surface;
      expect(s.y - surface).toBeCloseTo(0.5);
      expect(onDivingStone(s, s.x, s.z)).toBe(true);
      expect(onDivingStone(s, s.lipX + s.dx, s.lipZ + s.dz)).toBe(false);
      // seed-independent place (the map is authored)
      expect(s.x).toBeCloseTo(614.18, 1);
      expect(s.z).toBeCloseTo(425.3, 1);
    });
  }

  it('in the game: stand on the stone, walk off the lip and swim; swim back and climb on', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    const c = createHeightContext(7, 'moontrail', 2);
    const s = divingStone(c.world2)!;
    const pl = g.state.player;
    Object.assign(pl.position, { x: s.x, y: s.y + 3, z: s.z });
    for (let i = 0; i < 40; i++) g.step();
    expect(pl.position.y).toBeCloseTo(s.y + 1, 1);
    expect(pl.swimming).toBeFalsy();
    // the lip, then one metre beyond: deep water
    Object.assign(pl.position, { x: s.lipX + s.dx * 1.2, z: s.lipZ + s.dz * 1.2 });
    for (let i = 0; i < 60; i++) g.step();
    expect(pl.swimming).toBe(true);
    expect(pl.position.y).toBeLessThan(s.y);
    // a swimmer at the surface over the stone's end climbs on
    Object.assign(pl.position, { x: s.lipX - s.dx * 0.5, z: s.lipZ - s.dz * 0.5 });
    for (let i = 0; i < 10; i++) g.step();
    expect(pl.swimming).toBe(false);
    expect(pl.position.y).toBeCloseTo(s.y + 1, 1);
  });

  it('the terrain is untouched (the stone is not a ground edit)', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    const s = divingStone(c.world2)!;
    expect(c.heightAt(s.lipX, s.lipZ)).toBeCloseTo(s.bedY, 5);
    expect(c.heightAt(s.lipX, s.lipZ)).toBeLessThan(s.y - 1);
  });
});
