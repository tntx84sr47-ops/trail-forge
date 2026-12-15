/**
 * GFX-WINDTHROW W1 (client/src/render/windthrow-model.ts + windthrow-env.ts, no three import): wind-thrown trees lie
 * only in dense wood, downwind (toward +x within the spread), on good ground all along the trunk, not too steep, clear
 * of the camp and the keep circles; among real trees and never through a standing trunk; deterministic per seed/cell;
 * the trunk's base rides on its root plate and the whole log clears the ground.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { AMONG, TreeIndex, WINDTHROW, amongTrees, cellFallen, fallCellsAround, lies, trunkEnds, windthrowOn, type Fallen } from '../client/src/render/windthrow-model.ts';
import { windEnv } from '../client/src/render/windthrow-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: windEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-WINDTHROW W1: wind-thrown trees', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: in dense wood, downwind, on good ground, clear of the camp and keep circles, deterministic`, () => {
      const { e, seed: s } = env(seed);
      const cells = fallCellsAround(0, 0, 900);
      const all = cells.flatMap(([cx, cz]) => cellFallen(e, s, cx, cz));
      expect(all.length).toBeGreaterThan(100);
      for (const f of all) {
        expect(e.density(f.x, f.z)).toBeGreaterThanOrEqual(WINDTHROW.minDensity);
        expect(Math.abs(f.yaw - WINDTHROW.fallYaw)).toBeLessThanOrEqual(WINDTHROW.spread + 1e-9);
        expect(f.len).toBeGreaterThanOrEqual(WINDTHROW.lenMin);
        expect(f.len).toBeLessThanOrEqual(WINDTHROW.lenMax);
        expect(f.r).toBeGreaterThanOrEqual(WINDTHROW.rMin);
        expect(f.r).toBeLessThanOrEqual(WINDTHROW.rMax);
        expect(Math.hypot(f.x - e.camp.x, f.z - e.camp.z)).toBeGreaterThanOrEqual(WINDTHROW.campClear);
        expect(lies(e, f.x, f.z, f.yaw, f.len, f.plate)).toBe(true);
        const tip = { x: f.x + Math.sin(f.yaw) * f.len, z: f.z + Math.cos(f.yaw) * f.len };
        expect(e.ok(tip.x, tip.z)).toBe(true);
        for (const k of e.keep ?? []) expect(Math.hypot(k.x - tip.x, k.z - tip.z)).toBeGreaterThan(k.r);
      }
      const [cx, cz] = cells.find(([a, b]) => cellFallen(e, s, a, b).length > 0)!;
      expect(cellFallen(env(seed).e, s, cx, cz)).toEqual(cellFallen(e, s, cx, cz));
    });
  }

  it('the trunk rides on its root plate at the base, lies on the ground at the tip and clears the ground between', () => {
    const { e, seed } = env(7);
    const all = fallCellsAround(0, 0, 700).flatMap(([cx, cz]) => cellFallen(e, seed, cx, cz)).slice(0, 60);
    for (const f of all) {
      const t = trunkEnds(f, e.height);
      expect(t.by - e.height(f.x, f.z)).toBeGreaterThan(f.r);
      expect(t.ty).toBeGreaterThanOrEqual(e.height(t.tx, t.tz));
      for (const s of [0.25, 0.5, 0.75]) {
        const x = f.x + Math.sin(f.yaw) * f.len * s, z = f.z + Math.cos(f.yaw) * f.len * s;
        expect(t.by + (t.ty - t.by) * s).toBeGreaterThanOrEqual(e.height(x, z) + f.r * 0.5);
      }
    }
  });

  it('only among standing trees, never through a standing trunk', () => {
    const f: Fallen = { kind: 'thrown', x: 0, z: 0, yaw: Math.PI / 2, len: 10, r: 0.3, plate: 2, age: 0, tint: 0 };
    // alone in the open: no
    expect(amongTrees(f, new TreeIndex([]))).toBe(false);
    // in a wood, trees beside the log: yes
    const wood = [{ x: 3, z: 3 }, { x: 6, z: -3 }, { x: 9, z: 4 }, { x: 2, z: -4 }];
    expect(amongTrees(f, new TreeIndex(wood))).toBe(true);
    // a standing trunk on the log's line: no; and one just behind the root plate: no
    expect(amongTrees(f, new TreeIndex([...wood, { x: 5, z: 0.4 }]))).toBe(false);
    expect(amongTrees(f, new TreeIndex([...wood, { x: -1, z: 0 }]))).toBe(false);
    // too few trees round it: no
    expect(amongTrees(f, new TreeIndex(wood.slice(0, AMONG.minTrees - 1)))).toBe(false);
    expect(new TreeIndex(wood).near(0, 0, 5).length).toBe(2);
  });

  it('?windthrow=0 turns it off; none on Low', () => {
    expect(windthrowOn('')).toBe(true);
    expect(windthrowOn('?windthrow=0')).toBe(false);
    expect(WINDTHROW.reach.low).toBe(0);
  });
});
