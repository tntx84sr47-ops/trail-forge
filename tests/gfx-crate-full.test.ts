import { describe, expect, it } from 'vitest';
import type { PlacedBuild } from '../shared/types.ts';
import { CONTAINER_SLOTS } from '../shared/container.ts';
import { isFull, SPILL_PIECES, spillKey, spillLayout } from '../client/src/world/crate-full-model.ts';

const IDS = ['wood', 'plank', 'stone', 'brick', 'fiber', 'hay', 'cloth', 'ingot', 'rope', 'leather', 'hide', 'flour', 'meat', 'bread'];
const crate = (n: number, extra: Record<string, unknown> = {}) =>
  ({ uid: 'c1', id: 'crate', x: 0, y: 0, z: 0, rot: 0, store: { slots: IDS.slice(0, n).map((id, i) => ({ id, qty: 5 + i })) }, ...extra }) as unknown as PlacedBuild;

describe('GFX-39 a full crate shows it', () => {
  it('full = no free slot (the same cap as containerPut), shop tiers add slots', () => {
    expect(isFull(crate(CONTAINER_SLOTS - 1))).toBe(false);
    expect(isFull(crate(CONTAINER_SLOTS))).toBe(true);
    expect(isFull(crate(CONTAINER_SLOTS, { shopLvl: 1 }))).toBe(false);
    expect(isFull({ ...crate(CONTAINER_SLOTS), id: 'wall' } as PlacedBuild)).toBe(false);
  });

  it('the spill is the crate’s biggest stacks, stable per crate, around the front on the ground', () => {
    const rows = [{ id: 'wood', qty: 90 }, { id: 'stone', qty: 3 }, { id: 'axe', qty: 1 }, { id: 'cloth', qty: 40 }, { id: 'hay', qty: 20 }];
    const a = spillLayout('c1', rows);
    expect(a).toHaveLength(SPILL_PIECES);
    expect(spillLayout('c1', rows)).toEqual(a);
    expect(spillLayout('c2', rows)).not.toEqual(a);
    expect(a[0]!.shape).toBe('log'); // wood, the biggest stack
    expect(a.some((p) => p.color === 0xb59e74)).toBe(false); // the axe (1, a burlap sack) is the 5th stack: not spilled
    expect(spillLayout('c1', [{ id: 'axe', qty: 1 }]).every((p) => p.color === 0xb59e74)).toBe(true); // no GFX-7 look → sack
    for (const p of a) {
      expect(Math.hypot(p.x, p.z)).toBeLessThan(1.1);
      expect(p.y).toBeLessThan(0.3);
    }
    expect(a.filter((p) => p.z > 0.3).length).toBeGreaterThanOrEqual(5); // mostly before the front
    expect(spillLayout('c1', [])).toEqual([]);
    expect(spillKey({ uid: 'c1', x: 0, z: 0, rot: 0 }, rows)).toBe('c1@0.00,0.00,0.00=wood+cloth+hay+stone');
  });
});
