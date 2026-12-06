import { describe, it, expect } from 'vitest';
import { impostorAtlasLayout, impostorKeyFor } from '../client/src/world/build-impostor-atlas.ts';
import { createFarImpostor, triangleBudget } from '../client/src/world/build-lod.ts';
import type { PlacedBuild } from '../shared/index.ts';

const sample = (over: Partial<PlacedBuild> = {}): PlacedBuild =>
  ({
    uid: 'v-house-1',
    id: 'cabin',
    x: 0,
    y: 0,
    z: 0,
    rot: 0,
    mat: 'wood',
    stage: 'done',
    native: true,
    villageBuildingType: 'house',
    ...over,
  }) as PlacedBuild;

describe('G190 building atlas impostors', () => {
  it('atlas layout covers village types', () => {
    const layout = impostorAtlasLayout();
    expect(layout.keys).toContain('house');
    expect(layout.keys).toContain('tower');
    expect(layout.cols * layout.rows).toBeGreaterThanOrEqual(layout.keys.length);
    expect(impostorKeyFor('hall')).toBe('hall');
    expect(impostorKeyFor('nope')).toBe('default');
  });

  it('far LOD stays cheaper than mid and builds a mesh', () => {
    expect(triangleBudget(2)).toBeLessThan(triangleBudget(1));
    const far = createFarImpostor(sample({ villageBuildingType: 'tower' }));
    expect(far.userData.lod).toBe(2);
    expect(far.name).toBe('build-lod-far');
  });
});
