import { describe, expect, it } from 'vitest';
import { GLYPH, placesFor } from '../client/src/ui/panels/map-places.ts';
import { PLACES } from '../client/src/render/places-model.ts';
import { createHeightContext } from '../shared/terrain.ts';
import worldMap from '../data/world-map.json';

/** WORLD MAP-REAL-12: the GFX-PLACES / lighthouse / mangrove landmarks on the v2 map (map-places.ts has no three import). */
function stateOf(seed: number, mapId: 'moontrail' | 'florida') {
  const w = createHeightContext(seed, mapId, 2).world2!;
  const lakeside = w.villages.find((v) => v.id === 'lakeside');
  return {
    seed, mapId, worldV: 2 as const,
    villages: lakeside ? [{ id: 'lakeside', center: { x: lakeside.x, z: lakeside.z } }] : [],
    camp: { x: worldMap.camp.x, z: worldMap.camp.z },
  } as never;
}

describe('MAP-REAL-12 landmarks on the map', () => {
  it('every landmark art has a map glyph', () => {
    for (const d of PLACES) expect(GLYPH[d.art], d.art).toBeTruthy();
  });
  it('Moontrail seed 42: all 29 discoveries have a spot, no lighthouse or mangroves', () => {
    const p = placesFor(stateOf(42, 'moontrail'));
    expect(p.spots.length).toBe(29);
    expect(p.light).toBeNull();
    expect(p.mangroves.length).toBe(0);
    const ids = new Set(createHeightContext(42, 'moontrail', 2).world2!.poi.map((q) => q.id));
    for (const s of p.spots) expect(ids.has(s.id)).toBe(true);
  });
  it('Florida seed 42: coast places, the lighthouse beside the surf lantern, the mangrove belt', () => {
    const p = placesFor(stateOf(42, 'florida'));
    expect(p.spots.length).toBe(6);
    expect(p.light).not.toBeNull();
    expect(p.mangroves.length).toBeGreaterThan(20);
    console.log('florida light', p.light, 'mangroves', p.mangroves.length);
  });
  it('v1 worlds get nothing', () => {
    const p = placesFor({ ...(stateOf(42, 'moontrail') as object), worldV: 1 } as never);
    expect(p.spots.length + p.mangroves.length).toBe(0);
    expect(p.light).toBeNull();
  });
});
