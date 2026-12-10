import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { strawSpots } from '../shared/combat/straw-target.ts';
import { strawMapSpot } from '../shared/world/straw-map.ts';

/** WORLD S-fbcf548: the 🎯 disc of each village straw target on the map keeps off village icons / names. */
describe('WORLD S-fbcf548 straw targets on the map', () => {
  it('a clear spot stays where the target is', () => {
    expect(strawMapSpot({ x: 100, y: 100 }, { x: 90, y: 100 }, 8, 400, [])).toEqual({ x: 100, y: 100 });
  });
  it('a spot under the village icon steps outward, away from the village centre, until clear', () => {
    const icon = { x0: 80, y0: 90, x1: 110, y1: 110 };
    const s = strawMapSpot({ x: 100, y: 100 }, { x: 90, y: 100 }, 8, 400, [icon])!;
    expect(s.y).toBe(100);
    expect(s.x).toBeGreaterThan(100);
    expect(s.x - 8).toBeGreaterThanOrEqual(110);
  });
  it('outward blocked by a long name under the icon → another direction, still clear and near', () => {
    const icon = { x0: 85, y0: 85, x1: 115, y1: 115 };
    const name = { x0: 40, y0: 115, x1: 160, y1: 200 }; // the label below, far wider than 6 r
    const s = strawMapSpot({ x: 100, y: 106 }, { x: 100, y: 100 }, 8, 400, [icon, name])!;
    for (const b of [icon, name]) expect(b.x0 < s.x + 8 && b.x1 > s.x - 8 && b.y0 < s.y + 8 && b.y1 > s.y - 8).toBe(false);
    expect(Math.hypot(s.x - 100, s.y - 106)).toBeLessThanOrEqual(48);
  });
  it('no clear spot inside the map → null (nothing drawn half off the edge)', () => {
    const wall = { x0: 0, y0: 0, x1: 400, y1: 400 };
    expect(strawMapSpot({ x: 200, y: 200 }, { x: 190, y: 200 }, 8, 400, [wall])).toBeNull();
  });
  it('the read-only spots exist for the villages and do not store anything', () => {
    const g = createGame({ seed: 42, mapId: 'moontrail' });
    const before = g.state.combat?.straw?.length ?? 0;
    const spots = strawSpots(g.state, (x, z) => g.heightAt(x, z));
    expect(spots.length).toBeGreaterThan(0);
    expect(g.state.combat?.straw?.length ?? 0).toBe(before);
  });
});
