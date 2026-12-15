/**
 * GFX-WINDTHROW W1 (client/src/render/windthrow-model.ts + windthrow-env.ts, no three import): wind-thrown trees lie
 * only in dense wood, downwind (toward +x within the spread), on good ground all along the trunk, not too steep, clear
 * of the camp and the keep circles; among real trees and never through a standing trunk; deterministic per seed/cell;
 * the trunk's base rides on its root plate and the whole log clears the ground.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { AMONG, SNAG_BACK, TreeIndex, WINDTHROW, amongTrees, cellFallen, fallCellsAround, lies, trunkEnds, windthrowOn, type Fallen } from '../client/src/render/windthrow-model.ts';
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
        if (f.kind !== 'log') expect(Math.abs(f.yaw - WINDTHROW.fallYaw)).toBeLessThanOrEqual(WINDTHROW.spread + 1e-9);
        expect(f.len).toBeGreaterThanOrEqual(f.kind === 'thrown' ? WINDTHROW.lenMin : 3.5);
        expect(f.len).toBeLessThanOrEqual(WINDTHROW.lenMax);
        expect(f.r).toBeGreaterThanOrEqual(WINDTHROW.rMin);
        expect(f.r).toBeLessThanOrEqual(WINDTHROW.rMax);
        expect(Math.hypot(f.x - e.camp.x, f.z - e.camp.z)).toBeGreaterThanOrEqual(WINDTHROW.campClear);
        expect(lies(e, f.x, f.z, f.yaw, f.len, f.kind === 'thrown' ? f.plate : 0.5)).toBe(true);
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
      expect(t.by - e.height(f.x, f.z)).toBeGreaterThan(f.kind === 'log' ? f.r * 0.4 : f.kind === 'snag' ? f.r * 0.8 : f.r);
      expect(t.ty).toBeGreaterThanOrEqual(e.height(t.tx, t.tz));
      for (const s of [0.25, 0.5, 0.75]) {
        const x = f.x + Math.sin(f.yaw) * f.len * s, z = f.z + Math.cos(f.yaw) * f.len * s;
        expect(t.by + (t.ty - t.by) * s).toBeGreaterThanOrEqual(e.height(x, z) + f.r * (f.kind === 'log' ? 0.2 : 0.5));
      }
    }
  });

  it('only among standing trees, never through a standing trunk', () => {
    const f: Fallen = { kind: 'thrown', x: 0, z: 0, yaw: Math.PI / 2, len: 10, r: 0.3, plate: 2, age: 0, tint: 0, snagH: 0 };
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

  it('W2: a mix of thrown, snapped and rotting; snags stand behind their tops; old logs are short, mossy, any way round', () => {
    const { e, seed } = env(1);
    const all = fallCellsAround(0, 0, 900).flatMap(([cx, cz]) => cellFallen(e, seed, cx, cz));
    const by = (k: string) => all.filter((f) => f.kind === k);
    expect(by('thrown').length).toBeGreaterThan(all.length * 0.35);
    expect(by('snag').length).toBeGreaterThan(all.length * 0.1);
    expect(by('log').length).toBeGreaterThan(all.length * 0.1);
    for (const f of by('snag')) {
      expect(f.snagH).toBeGreaterThanOrEqual(WINDTHROW.snagMin);
      expect(f.snagH).toBeLessThanOrEqual(WINDTHROW.snagMax);
      expect(f.plate).toBe(0);
      // the snag's own spot behind the top is good ground too
      expect(e.ok(f.x - Math.sin(f.yaw) * SNAG_BACK, f.z - Math.cos(f.yaw) * SNAG_BACK)).toBe(true);
    }
    for (const f of [...by('thrown'), ...by('log')]) expect(f.snagH).toBe(0);
    for (const f of by('log')) {
      expect(f.age).toBeGreaterThanOrEqual(0.75);
      expect(f.len).toBeLessThanOrEqual(WINDTHROW.lenMax * 0.55 + 1e-9);
    }
    // logs lie every way: some well outside the storm's spread
    expect(by('log').some((f) => Math.abs(f.yaw - WINDTHROW.fallYaw) > WINDTHROW.spread)).toBe(true);
  });
});
