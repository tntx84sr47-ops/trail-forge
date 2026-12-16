/**
 * GFX-WOODFLOOR W1 (client/src/render/woodfloor-model.ts + woodfloor-env.ts, no three import): the forest floor of a v2
 * Moontrail world lies where the woods are (the densityAt field), only on ground a tree may stand on, clear of the camp,
 * the villages' worked ring and every other lane's keep circles; the pinewood drops needles and cones, the lake wood
 * leaves; deterministic per cell; nothing on Florida / v1 worlds.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { cellItems, cellsAround, FLOOR, fernLean, keptAt, woodfloorOn, type FloorItem } from '../client/src/render/woodfloor-model.ts';
import { floorEnv } from '../client/src/render/woodfloor-env.ts';

function world(seed: number, mapId: 'moontrail' | 'florida' = 'moontrail', worldV = 2) {
  const g = createGame({ seed, worldV, mapId } as never);
  for (let i = 0; i < 4; i++) g.tick(0.25);
  return g;
}

/** Items in a square of side 2·half round (x, z). */
function around(env: NonNullable<ReturnType<typeof floorEnv>>, seed: number, x: number, z: number, half: number): FloorItem[] {
  return cellsAround(x, z, half * 1.42).flatMap(([cx, cz]) => cellItems(env, seed, cx, cz)).filter((i) => Math.abs(i.x - x) <= half && Math.abs(i.z - z) <= half);
}

describe('GFX-WOODFLOOR W1–W2: the forest floor under the v2 woods', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: the floor follows the woods and keeps clear of everything else`, () => {
      const g = world(seed);
      const env = floorEnv(g.state)!;
      expect(env).toBeTruthy();
      // a 400 m square round the Old pinewood (the meadow edge to the north, the ridge foot to the west)
      const items = around(env, seed, -300, -170, 200);
      expect(items.length).toBeGreaterThan(600);
      const dens = items.map((i) => env.density(i.x, i.z));
      expect(Math.min(...dens)).toBeGreaterThanOrEqual(FLOOR.minDensity);
      for (const i of items) {
        expect(env.ok(i.x, i.z)).toBe(true);
        expect(Math.hypot(i.x - env.camp.x, i.z - env.camp.z)).toBeGreaterThanOrEqual(FLOOR.campClear);
        expect(env.keep!.some((k) => Math.hypot(k.x - i.x, k.z - i.z) < k.r)).toBe(false);
        expect(i.s).toBeGreaterThan(0.7);
        expect(i.s).toBeLessThan(1.3);
      }
      // deep woods are carpeted, open land bare: items per sampled cell rise with the density there
      const byBand = [0, 0, 0], cellsInBand = [0, 0, 0];
      for (let cx = -50; cx < 0; cx += 2) for (let cz = -38; cz < 12; cz += 2) {
        const x = (cx + 0.5) * FLOOR.cell, z = (cz + 0.5) * FLOOR.cell;
        const d = env.density(x, z);
        const b = d < 0.3 ? 0 : d < 0.55 ? 1 : 2;
        cellsInBand[b]!++;
        byBand[b]! += cellItems(env, seed, cx, cz).length;
      }
      const per = byBand.map((n, b) => n / Math.max(1, cellsInBand[b]!));
      expect(per[2]!).toBeGreaterThan(per[1]! * 1.3);
      expect(per[1]!).toBeGreaterThan(per[0]!);
      // pine country: needles and cones; elsewhere leaves
      const pine = items.filter((i) => env.region(i.x, i.z) === 'forest');
      expect(pine.length).toBeGreaterThan(100);
      expect(pine.every((i) => i.needles)).toBe(true);
      expect(pine.some((i) => i.kind === 'cones')).toBe(true);
      for (const kind of ['litter', 'fern', 'stump', 'branch', 'toadstool', 'stone'] as const) expect(items.some((i) => i.kind === kind), kind).toBe(true);
      // deterministic per cell
      expect(cellItems(floorEnv(world(seed).state)!, seed, -20, -10)).toEqual(cellItems(env, seed, -20, -10));
    });
  }

  it('W2: quality shares only add things, ridge bracken is rust, fronds lean downwind within bounds', () => {
    const env = floorEnv(world(5).state)!;
    const items = cellsAround(-560, -470, 120).flatMap(([cx, cz]) => cellItems(env, 5, cx, cz));
    expect(items.length).toBeGreaterThan(100);
    const at = (share: number) => items.filter((i) => keptAt(i, share));
    const med = at(FLOOR.share.medium!), high = at(FLOOR.share.high!), ultra = at(FLOOR.share.ultra!);
    expect(ultra.length).toBe(items.length);
    for (const i of med) expect(high).toContain(i); // raising the quality never removes a thing
    const nonLitter = items.filter((i) => i.kind !== 'litter').length;
    expect(med.filter((i) => i.kind !== 'litter').length / nonLitter).toBeGreaterThan(0.45);
    expect(med.filter((i) => i.kind !== 'litter').length / nonLitter).toBeLessThan(0.75);
    expect(items.filter((i) => i.kind === 'litter').every((i) => keptAt(i, 0.1))).toBe(true);
    for (const i of items) expect(i.rust).toBe(env.region(i.x, i.z) === 'ridge');
    expect(items.some((i) => i.rust)).toBe(true);
    expect(fernLean(0.9, 0.8, 0, 0)).toBeGreaterThan(fernLean(0.1, 0, 0, 0) * 3);
    for (let t = 0; t < 30; t += 0.4) { const l = fernLean(1, 1, t, 2); expect(l).toBeGreaterThan(0); expect(l).toBeLessThan(0.3); }
  });

  it('no forest floor on Florida; the family v1 world has one (W122)', () => {
    expect(floorEnv(world(1, 'florida').state)).toBeNull();
    expect(floorEnv(world(1, 'moontrail', 1).state)).not.toBeNull(); // ==== WORLD ==== W122: the v1 woods have their floor now
  });

  it('cellsAround covers the reach disc and nothing far outside it', () => {
    const cs = cellsAround(5, -7, 70);
    for (const [cx, cz] of cs) {
      const nx = Math.max(cx * FLOOR.cell, Math.min(5, (cx + 1) * FLOOR.cell)), nz = Math.max(cz * FLOOR.cell, Math.min(-7, (cz + 1) * FLOOR.cell));
      expect(Math.hypot(nx - 5, nz + 7)).toBeLessThanOrEqual(70);
    }
    for (let a = 0; a < 6.28; a += 0.3) {
      const x = 5 + Math.sin(a) * 69, z = -7 + Math.cos(a) * 69;
      expect(cs.some(([cx, cz]) => cx === Math.floor(x / FLOOR.cell) && cz === Math.floor(z / FLOOR.cell))).toBe(true);
    }
    expect(FLOOR.reach.low).toBe(0);
    expect(woodfloorOn('?woodfloor=0')).toBe(false);
    expect(woodfloorOn('')).toBe(true);
  });
});
