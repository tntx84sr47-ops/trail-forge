import { createHeightContext } from '../shared/terrain.ts';
import {
  FLOWER_TRIS,
  LEGACY_FLOWER_TRIS,
  flowerMeshData,
  flowerPlaceCap,
  flowerTriangleCount,
  flowersOn,
  placeFlowers,
  triangleSavings,
  type FlowerWorld,
} from '../client/src/render/flower-field-model.ts';

function flat(over: Partial<FlowerWorld> = {}): FlowerWorld {
  return {
    seed: 7,
    heightAt: () => 12,
    waterLevel: 4,
    lake: { x: 9000, z: 9000, radius: 10 },
    camp: { x: 0, z: 0 },
    villages: [],
    regionAt: () => ({ id: 'meadow', inside: true }),
    ...over,
  };
}

function bins(xs: { x: number; z: number }[], size: number, ox: number, oz: number, radius: number): number[] {
  const g = new Map<string, number>();
  for (const f of xs) {
    const k = `${Math.floor(f.x / size)},${Math.floor(f.z / size)}`;
    g.set(k, (g.get(k) ?? 0) + 1);
  }
  const counts: number[] = [];
  for (let x = ox - radius; x <= ox + radius; x += size) {
    for (let z = oz - radius; z <= oz + radius; z += size) {
      if ((x - ox) ** 2 + (z - oz) ** 2 > radius * radius) continue;
      counts.push(g.get(`${Math.floor(x / size)},${Math.floor(z / size)}`) ?? 0);
    }
  }
  return counts;
}

function v2(seed = 42): FlowerWorld {
  const c = createHeightContext(seed, 'moontrail', 2);
  const w = c.world2!;
  return {
    seed,
    heightAt: c.heightAt,
    waterLevel: c.waterLevel,
    lake: { x: c.lake.x, z: c.lake.z, radius: c.lakeRadius },
    camp: { x: c.camp.x, z: c.camp.z },
    villages: w.villages.map((v) => ({ x: v.x, z: v.z, r: v.radius })),
    regionAt: (x, z) => w.regionAt(x, z),
    riverAt: (x, z) => {
      const h = w.riverAt(x, z);
      return h ? { d: h.d, width: h.river.width, depth: h.depth } : null;
    },
    roadAt: (x, z) => {
      const r = w.roadAt(x, z);
      return r ? { w: r.w } : null;
    },
  };
}

describe('flower field', () => {
  it('builds a 6-triangle blossom and saves the camp sphere triangles', () => {
    const data = flowerMeshData();
    expect(flowerTriangleCount(data)).toBe(FLOWER_TRIS);
    expect(data.colors.length).toBe(data.positions.length);
    // High camp batch: 1,050 spheres × 30 tris = 31,500 → × 6 = 6,300, save 25,200, same one draw.
    expect(LEGACY_FLOWER_TRIS).toBe(30);
    expect(triangleSavings(1050, 1050)).toBe(25_200);
    expect(flowerPlaceCap(1050, 1050)).toBe(1050);
    // a budget-thinned batch of 40 spheres (1,200 tris) may hold at most 200 blossoms
    expect(flowerPlaceCap(1050, 40)).toBe(200);
    expect(triangleSavings(40, 200)).toBeGreaterThanOrEqual(0);
  });

  it('stays off on Low, battery saver, software GL and ?flowers=0', () => {
    expect(flowersOn({ quality: 'high', software: false, flowersOff: false })).toBe(true);
    expect(flowersOn({ quality: 'medium', software: false, flowersOff: false })).toBe(true);
    expect(flowersOn({ quality: 'ultra', software: false, flowersOff: false })).toBe(true);
    expect(flowersOn({ quality: 'low', software: false, flowersOff: false })).toBe(false);
    expect(flowersOn({ quality: 'high', software: true, flowersOff: false })).toBe(false);
    expect(flowersOn({ quality: 'high', batterySaver: true, software: false, flowersOff: false })).toBe(false);
    expect(flowersOn({ quality: 'high', software: false, flowersOff: true })).toBe(false);
  });

  it('puts meadow patches of mixed species, with real gaps, and keeps water, cliffs and roads clear', () => {
    const meadow = placeFlowers(flat(), 40, 40, { cap: 600, radius: 36 });
    expect(meadow.length).toBeGreaterThan(40);
    const species = new Set(meadow.map((f) => f.species));
    expect(species.has('buttercup') || species.has('oxeye')).toBe(true);
    expect(meadow.filter((f) => f.habitat === 'meadow').length).toBeGreaterThan(meadow.length * 0.7);
    const cells = bins(meadow, 12, 40, 40, 36);
    const empty = cells.filter((n) => n === 0).length;
    const mean = cells.reduce((a, b) => a + b, 0) / cells.length;
    const max = Math.max(...cells);
    expect(empty / cells.length).toBeGreaterThan(0.08);
    expect(max).toBeGreaterThan(mean * 1.6);
    const again = placeFlowers(flat(), 40, 40, { cap: 600, radius: 36 });
    expect(again.map((f) => [f.x, f.z, f.species])).toEqual(meadow.map((f) => [f.x, f.z, f.species]));

    const bank = placeFlowers(
      flat({
        riverAt: () => ({ d: 6, width: 8, depth: 0 }),
      }),
      40,
      40,
      { cap: 400, radius: 30 },
    );
    expect(bank.filter((f) => f.species === 'iris').length).toBeGreaterThan(bank.length * 0.6);

    expect(placeFlowers(flat({ heightAt: (x) => x * 0.9 }), 20, 0, { cap: 200, radius: 24 })).toEqual([]);
    expect(placeFlowers(flat({ roadAt: () => ({ w: 1 }) }), 40, 40, { cap: 200, radius: 24 })).toEqual([]);
    expect(
      placeFlowers(flat({ lake: { x: 40, z: 40, radius: 80 }, waterLevel: 4, heightAt: () => 4.2 }), 40, 40, { cap: 200, radius: 20 }),
    ).toEqual([]);
  });

  it('favours a forest edge over the deep wood', () => {
    const wood = flat({ regionAt: () => ({ id: 'forest', inside: true }) });
    const deep = placeFlowers(wood, -80, -80, { cap: 400, radius: 28 });
    const edgeWorld = flat({
      regionAt: (x) => ({ id: x < 0 ? 'forest' : 'meadow', inside: true }),
    });
    const edge = placeFlowers(edgeWorld, 0, 0, { cap: 400, radius: 28 });
    expect(edge.length).toBeGreaterThan(deep.length);
    expect(edge.some((f) => f.habitat === 'edge' && f.species === 'violet')).toBe(true);
    expect(deep.every((f) => f.habitat === 'glade')).toBe(true);
  });

  it('follows the v2 terrain: meadows and banks bloom, the ridge and the river channel do not', () => {
    const w = v2(42);
    const meadow = placeFlowers(w, -180, 300, { cap: 500, radius: 42 });
    const ridge = placeFlowers(w, -650, -490, { cap: 500, radius: 42 });
    const forest = placeFlowers(w, -320, -255, { cap: 500, radius: 42 });
    expect(meadow.length).toBeGreaterThan(30);
    expect(meadow.length).toBeGreaterThan(ridge.length);
    expect(meadow.length).toBeGreaterThan(forest.length);
    const species = new Set(meadow.map((f) => f.species));
    expect(species.size).toBeGreaterThanOrEqual(2);

    let bankAt: { x: number; z: number } | null = null;
    for (let x = -40; x <= 220 && !bankAt; x += 6) {
      for (let z = -80; z <= 80 && !bankAt; z += 6) {
        const rv = w.riverAt!(x, z);
        if (!rv) continue;
        const half = rv.width / 2;
        if (rv.depth <= 0.05 && rv.d > half + 0.5 && rv.d < half + 7) bankAt = { x, z };
      }
    }
    expect(bankAt).not.toBeNull();
    const bank = placeFlowers(w, bankAt!.x, bankAt!.z, { cap: 300, radius: 22 });
    expect(bank.some((f) => f.species === 'iris' || f.habitat === 'bank')).toBe(true);
    for (const f of [...meadow, ...bank, ...forest, ...ridge]) {
      const rv = w.riverAt!(f.x, f.z);
      expect(rv == null || rv.depth <= 0.06).toBe(true);
      const hx = w.heightAt(f.x + 2.5, f.z) - w.heightAt(f.x - 2.5, f.z);
      const hz = w.heightAt(f.x, f.z + 2.5) - w.heightAt(f.x, f.z - 2.5);
      expect(Math.hypot(hx, hz) / 5).toBeLessThanOrEqual(0.46);
    }
  });
});
