import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { V1_MAP_WATERS, brookLinePx, v1MapWaters } from '../shared/world/v1-map-waters.ts';
import { v1BrooksOf } from '../shared/world/v1-brook.ts';

describe('W118 V1-MAP-WATERS: the family map gets the brook, its ponds, the footpaths and the crossings', () => {
  const g = createGame({ seed: 42, worldV: 1, mapId: 'moontrail' } as never);
  const st = g.state;
  it('takes the same brook and paths the 3D world draws', () => {
    const w = v1MapWaters(st, g.heightAt, g.waterLevel);
    const brooks = v1BrooksOf(st);
    expect(w.brooks.length).toBe(brooks.length);
    expect(w.brooks[0]!.pts.length).toBe(brooks[0]!.pts.length);
    expect(w.paths.length).toBeGreaterThan(1);
    expect(w.paths.some((p) => p.main)).toBe(true);
    expect(w.crossings.length).toBeGreaterThan(0);
    // memoised: the base redraws (language, size) reuse one computation
    expect(v1MapWaters(st, g.heightAt, g.waterLevel)).toBe(w);
  });
  it('the brook line widens from spring to mouth and is never thinner than the real water', () => {
    const k = 1;
    const spring = brookLinePx({ x: 0, z: 0, w: 0.4, t: 0 }, k);
    const mouth = brookLinePx({ x: 0, z: 0, w: 0.4, t: 1 }, k);
    expect(spring).toBeCloseTo(V1_MAP_WATERS.brookMinPx);
    expect(mouth).toBeCloseTo(V1_MAP_WATERS.brookMouthPx);
    expect(brookLinePx({ x: 0, z: 0, w: 3, t: 0 }, 4)).toBe(12);
  });
  it('a v2 world has no v1 waters on its map', () => {
    expect(v1MapWaters({ ...st, worldV: 2 }, g.heightAt, g.waterLevel)).toEqual({ brooks: [], paths: [], crossings: [] });
  });
});
