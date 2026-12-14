import { describe, expect, it } from 'vitest';
import { CARAVAN_DRAW_M, caravanBag, caravanKg, caravansShown, LEAD_AHEAD, leaderAt, mainCargo, porterCargo } from '../client/src/world/caravan-view-model.ts';
import { horseLoadLayout } from '../client/src/actors/horse-load-model.ts';
import { unitWeight } from '../shared/weight.ts';

const cv = (id: string, x: number, z: number, extra: Record<string, unknown> = {}) => ({ id, x, z, yaw: 0, cargo: { wood: 14 }, horse: true, progress: 0.2, ...extra });

describe('GFX-13 caravan view model', () => {
  it('draws the nearest caravans in range, at most two, never delivered ones', () => {
    const list = [cv('a', 50, 0), cv('b', 10, 0), cv('c', 20, 0), cv('d', CARAVAN_DRAW_M + 5, 0), cv('e', 1, 0, { progress: 1 })];
    expect(caravansShown(list, 0, 0).map((c) => c.id)).toEqual(['b', 'c']);
    expect(caravansShown(list, 0, 0, 5).map((c) => c.id)).toEqual(['b', 'c', 'a']);
    expect(caravansShown(undefined, 0, 0)).toEqual([]);
  });

  it('the pack horse carries the cargo as goods with a look; the kg grows with the amount up to a full load', () => {
    expect(caravanKg(3)).toBe(12.8);
    expect(caravanKg(100)).toBe(40);
    const bag = caravanBag({ wood: 14 });
    expect(bag).toHaveLength(1);
    expect(bag[0]!.id).toBe('wood');
    const kg = bag[0]!.qty * unitWeight('wood');
    expect(kg).toBeGreaterThan(25);
    expect(kg).toBeLessThanOrEqual(40.5);
    expect(horseLoadLayout(bag, false).length).toBeGreaterThanOrEqual(3);
    // food shows as meat (as a trade pack does); coins never show
    expect(caravanBag({ food: 20, coins: 50 }).map((r) => r.id)).toEqual(['meat']);
    expect(caravanBag({})).toEqual([]);
  });

  it('a porter carries its biggest kind in the villager rig arms', () => {
    expect(mainCargo({ wood: 3, stone: 9 })).toBe('stone');
    expect(porterCargo({ wood: 12 })).toBe('wood');
    expect(porterCargo({ stone: 5 })).toBe('stone');
    expect(porterCargo({ fiber: 8 })).toBe('food');
    expect(porterCargo({})).toBeNull();
  });

  it('the leader walks ahead of the horse, a little to the side; a porter walks at the caravan point', () => {
    for (const yaw of [0, 1, -2.5]) {
      const c = { x: 10, z: 5, yaw, horse: true };
      const l = leaderAt(c);
      const ahead = (l.x - c.x) * Math.sin(yaw) + (l.z - c.z) * Math.cos(yaw);
      expect(ahead).toBeCloseTo(LEAD_AHEAD, 5);
      expect(Math.hypot(l.x - c.x, l.z - c.z)).toBeLessThan(LEAD_AHEAD + 0.6);
    }
    expect(leaderAt({ x: 3, z: 4, yaw: 1, horse: false })).toEqual({ x: 3, z: 4 });
  });
});
