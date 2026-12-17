import { describe, expect, it } from 'vitest';
import type { PlacedBuild } from '../shared/types.ts';
import { stationMax } from '../shared/repair.ts';
import { damageKey, damageQuads, stationStage, wearStage } from '../client/src/world/build-damage-model.ts';

const bench = (sdur: number | undefined, extra: Record<string, unknown> = {}) =>
  ({ uid: 'wb1', id: 'workbench', mat: 'wood', x: 2, y: 1, z: 3, rot: 0, ...(sdur === undefined ? {} : { sdur }), ...extra }) as unknown as PlacedBuild;

describe('GFX-42a stations show their wear', () => {
  it('a workbench weathers under 70 %, cracks under 35 %, shows broken only at 0 (crafting blocked)', () => {
    const max = stationMax(bench(undefined));
    expect(stationStage(bench(undefined))).toBe(0);
    expect(stationStage(bench(max * 0.75))).toBe(0);
    expect(stationStage(bench(max * 0.6))).toBe(1);
    expect(stationStage(bench(max * 0.3))).toBe(2);
    expect(stationStage(bench(1))).toBe(2);
    expect(stationStage(bench(0))).toBe(3);
    // A tier-3 bench has more durability: the same sdur is less worn.
    expect(stationStage(bench(100, { id: 'workbench_3' }))).toBe(1);
  });

  it('the bench top (level, facing up) and its four slab edges carry (the top twice, crossed) the overlay; a sound bench none', () => {
    expect(damageQuads(bench(undefined))).toEqual([]);
    const q = damageQuads(bench(0));
    expect(q).toHaveLength(6);
    expect(q[0]).toMatchObject({ up: true, stage: 3, x: 2, z: 3 });
    expect(q[1]).toMatchObject({ up: true, stage: 3, x: 2, z: 3 });
    expect(q[1]!.yaw - q[0]!.yaw).toBeCloseTo(Math.PI, 5);
    expect(q[0]!.y).toBeCloseTo(1 + 1.0, 1); // top of a 1 m bench standing at y 1
    for (const e of q.slice(2)) {
      expect(e.up).toBeUndefined();
      expect(e.y).toBeGreaterThan(1.7);
      expect(e.y).toBeLessThan(2);
    }
    expect(damageQuads(bench(0, { stage: 'frame' }))).toEqual([]);
  });

  it('the re-layout key follows the wear stage, not every point of wear', () => {
    const max = stationMax(bench(undefined));
    const k = (d: number) => damageKey([bench(d)], { x: 0, z: 0 });
    expect(k(max * 0.6)).toBe(k(max * 0.5));
    expect(k(max * 0.6)).not.toBe(k(max * 0.3));
    expect(k(max)).toBe('');
    expect(wearStage(bench(0))).toBe(3);
  });
});
