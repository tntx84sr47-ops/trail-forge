/**
 * WORLD QUEUE-WORLD-4 W13 (2) — decor height after an earthwork (shared/world/decor-ground.ts): with no delta the decor
 * stands on the base terrain (same function, props unchanged); a committed delta raising one tile lifts exactly the
 * props in that tile by the delta and leaves the others; a newer rev is picked up (cache keyed by rev).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { DELTA_POSTS, DELTA_TILE, emptyDelta, encodeTile, type TerrainDelta } from '../shared/world/terrain-delta.ts';
import { decorHeightAt, propsGrounded } from '../shared/world/decor-ground.ts';
import { propsClear } from '../shared/world/region-props.ts';

const tileOf = (x: number, z: number) => `${Math.floor(x / DELTA_TILE)},${Math.floor(z / DELTA_TILE)}`;
const raised = (key: string, cm: number, rev: number): TerrainDelta => {
  const grid = new Int16Array(DELTA_POSTS * DELTA_POSTS).fill(cm);
  return { ...emptyDelta(), rev, tiles: { [key]: encodeTile(grid) } };
};

describe('W13 decor height after an earthwork', () => {
  it('no delta: base height, props as placed', () => {
    const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    const c = createHeightContext(7, 'moontrail', 2);
    expect(decorHeightAt(g.state, c)).toBe(c.heightAt);
    expect(propsGrounded(g.state, c)).toEqual(propsClear(g.state, c));
  });

  it('a raised tile lifts the props in it (and only those); a newer rev is followed', () => {
    const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    const c = createHeightContext(7, 'moontrail', 2);
    const before = propsClear(g.state, c);
    const p0 = before[0]!;
    const key = tileOf(p0.x, p0.z);
    // posts sit on the tile edges: a whole tile raised by 1.5 m lifts every point inside it by 1.5 m
    g.state.terrainDelta = raised(key, 150, 1);
    const after = propsGrounded(g.state, c);
    expect(after.length).toBe(before.length);
    for (let i = 0; i < before.length; i++) {
      const a = after[i]!;
      const b = before[i]!;
      if (tileOf(b.x, b.z) === key) expect(a.y - c.heightAt(b.x, b.z)).toBeCloseTo(1.5, 2);
      else expect(a.y).toBeCloseTo(b.y, 6);
    }
    expect(decorHeightAt(g.state, c)(p0.x, p0.z) - c.heightAt(p0.x, p0.z)).toBeCloseTo(1.5, 2);
    // the next project lowers the same tile: the cached function follows the new rev
    g.state.terrainDelta = raised(key, -80, 2);
    expect(decorHeightAt(g.state, c)(p0.x, p0.z) - c.heightAt(p0.x, p0.z)).toBeCloseTo(-0.8, 2);
  });
});
