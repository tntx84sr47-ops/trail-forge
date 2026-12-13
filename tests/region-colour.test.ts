/* One region palette: the map fill is derived from the ground tint, and both files read that module. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { REGION_GROUND } from '../client/src/render/world2/ground-bake.ts';
import {
  LEGACY_MAP_FILL,
  REGION_GROUND_COLOUR,
  mapRegionFill,
  regionFill,
  regionSwatch,
} from '../client/src/render/region-colour.ts';

describe('region colour shared by the map and the ground', () => {
  it('keeps the ground tint the terrain already used', () => {
    expect(REGION_GROUND.forest.tint).toEqual([0.74, 0.9, 0.66]);
    expect(REGION_GROUND.meadow.tint).toEqual([1.14, 1.06, 0.7]);
    expect(REGION_GROUND.ridge.rock).toBe(0.55);
    expect(REGION_GROUND.lighthouse.sand).toBe(0.42);
    expect(REGION_GROUND).toBe(REGION_GROUND_COLOUR);
  });

  it('paints the map from that tint, so a forest is greener than a ridge and a meadow is yellower', () => {
    const forest = regionSwatch('forest');
    const meadow = regionSwatch('meadow');
    const ridge = regionSwatch('ridge');
    expect(forest.g).toBeGreaterThan(forest.r);
    expect(forest.g - forest.b).toBeGreaterThan(ridge.g - ridge.b);
    expect(meadow.r + meadow.g).toBeGreaterThan(forest.r + forest.g);
    expect(meadow.b).toBeLessThan(meadow.g);
    for (const id of Object.keys(LEGACY_MAP_FILL)) {
      expect(regionFill(id), id).not.toBe(LEGACY_MAP_FILL[id]);
      expect(mapRegionFill(id, '?mapcolour=0')).toBe(LEGACY_MAP_FILL[id]);
      expect(mapRegionFill(id, '?gpu=1')).toBe(regionFill(id));
    }
  });

  it('is the only fill the map and the ground read', () => {
    const map = readFileSync('client/src/ui/panels/map-v2.ts', 'utf8');
    const ground = readFileSync('client/src/render/world2/ground-bake.ts', 'utf8');
    expect(map).toContain("import { mapRegionFill } from '../../render/region-colour.ts'");
    expect(map).toContain('mapRegionFill(r.id, location.search)');
    expect(map.includes('#8fb27f')).toBe(false);
    expect(ground).toContain("import { REGION_GROUND_COLOUR } from '../region-colour.ts'");
    expect(ground).toContain('export const REGION_GROUND');
  });
});
