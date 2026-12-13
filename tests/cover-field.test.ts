import { createHeightContext } from '../shared/terrain.ts';
import type { FlowerWorld } from '../client/src/render/flower-field-model.ts';
import { coverSample } from '../client/src/render/flower-field-model.ts';
import {
  FERN_TRIS,
  GRASS_BLADE_TRIS,
  LEGACY_FERN_TRIS,
  LEGACY_SHRUB_TRIS,
  SHRUB_TRIS,
  coverOn,
  fernMeshData,
  grassKeepFraction,
  grassMask,
  meshTris,
  shrubMeshData,
  triangleSavings,
  worthSwap,
} from '../client/src/render/cover-model.ts';

function world(id: string): FlowerWorld {
  return {
    seed: 3,
    heightAt: () => 14,
    waterLevel: 2,
    lake: { x: 8000, z: 8000, radius: 4 },
    camp: { x: 8000, z: 8000 },
    villages: [],
    regionAt: () => ({ id, inside: true }),
  };
}

describe('cover shrubs, ferns and grass', () => {
  it('builds a shrub and a fern that are cheaper than the camp batches', () => {
    expect(meshTris(shrubMeshData())).toBe(SHRUB_TRIS);
    expect(meshTris(fernMeshData())).toBe(FERN_TRIS);
    expect(SHRUB_TRIS).toBeLessThan(LEGACY_SHRUB_TRIS);
    expect(FERN_TRIS).toBeLessThan(LEGACY_FERN_TRIS);
    expect(worthSwap(88, 12)).toBe(true);
    expect(worthSwap(192, 12)).toBe(true);
    expect(worthSwap(10, 12)).toBe(false);
    // What a full high batch costs before the undergrowth budget thins it.
    expect(triangleSavings(520, 88, 520, 12)).toBe(520 * 76);
    expect(triangleSavings(220, 192, 220, 12)).toBe(220 * 180);
    expect(GRASS_BLADE_TRIS).toBe(4);
  });

  it('stays off on Low, battery saver, software GL and the off switch', () => {
    expect(coverOn({ quality: 'high', software: false, off: false })).toBe(true);
    expect(coverOn({ quality: 'medium', software: false, off: false })).toBe(true);
    expect(coverOn({ quality: 'low', software: false, off: false })).toBe(false);
    expect(coverOn({ quality: 'high', software: true, off: false })).toBe(false);
    expect(coverOn({ quality: 'high', batterySaver: true, software: false, off: false })).toBe(false);
    expect(coverOn({ quality: 'ultra', software: false, off: true })).toBe(false);
  });

  it('keeps every meadow blade and thins the deep wood', () => {
    expect(grassKeepFraction('meadow')).toBe(1);
    expect(grassKeepFraction('edge')).toBeGreaterThan(grassKeepFraction('glade'));
    expect(grassKeepFraction('glade')).toBeGreaterThan(grassKeepFraction('heath'));
    expect(grassKeepFraction('none')).toBe(0);
    const blades = Array.from({ length: 500 }, (_, i) => ({ x: (i % 25) * 4, z: Math.floor(i / 25) * 4 }));
    const meadow = grassMask(world('meadow'), blades);
    const wood = grassMask(world('forest'), blades);
    const kept = (m: boolean[]) => m.filter(Boolean).length;
    expect(kept(meadow)).toBe(blades.length);
    expect(kept(wood)).toBeGreaterThan(40);
    expect(kept(wood)).toBeLessThan(blades.length * 0.4);
  });

  it('reads the v2 ground: a meadow keeps more grass than the ridge', () => {
    const c = createHeightContext(42, 'moontrail', 2);
    const w2 = c.world2!;
    const world: FlowerWorld = {
      seed: 42,
      heightAt: c.heightAt,
      waterLevel: c.waterLevel,
      lake: { x: c.lake.x, z: c.lake.z, radius: c.lakeRadius },
      camp: c.camp,
      villages: [],
      regionAt: (x, z) => w2.regionAt(x, z),
      riverAt: (x, z) => {
        const h = w2.riverAt(x, z);
        return h ? { d: h.d, width: h.river.width, depth: h.depth } : null;
      },
      roadAt: (x, z) => {
        const r = w2.roadAt(x, z);
        return r ? { w: r.w } : null;
      },
    };
    const meadow = coverSample(world, -180, 300, true);
    const ridge = coverSample(world, -650, -490, true);
    expect(grassKeepFraction(meadow.habitat)).toBeGreaterThan(grassKeepFraction(ridge.habitat));
    expect(meadow.habitat === 'meadow' || meadow.habitat === 'edge').toBe(true);
  });
});
