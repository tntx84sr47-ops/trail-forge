/**
 * WORLD W137 V1-TRAIL-GROUND — the wood trails as a sparse distance field (client/src/render/world2/v1-trail-tiles.ts,
 * pure): tiles only where a trail passes, the sampled distance matches the exact one (bilinear, seamless across tile
 * edges), far away and outside the grid it reads maxD, far fewer bytes than a world-sized field.
 */
import { describe, expect, it } from 'vitest';
import { TRAIL_TILES, bakeTrailTiles, sampleTrailTiles, type P2 } from '../client/src/render/world2/v1-trail-tiles.ts';

const segD = (px: number, pz: number, a: P2, b: P2) => {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / L2));
  return Math.hypot(px - a.x - t * dx, pz - a.z - t * dz);
};
// two trails: a long bent one far out (like Deer Grove's) and a short one branching off it
const t1: P2[] = [{ x: 10, z: 5 }, { x: 120, z: 60 }, { x: 260, z: 70 }, { x: 410, z: 190 }];
const t2: P2[] = [{ x: 260, z: 70 }, { x: 300, z: -40 }];
const exact = (x: number, z: number) => {
  let d = Infinity;
  for (const pts of [t1, t2]) for (let i = 1; i < pts.length; i++) d = Math.min(d, segD(x, z, pts[i - 1]!, pts[i]!));
  return Math.min(d, TRAIL_TILES.maxD);
};

describe('W137 v1 trail ground', () => {
  it('no trails: no field, everything far', () => {
    expect(bakeTrailTiles([])).toBeNull();
    expect(sampleTrailTiles(null, 0, 0)).toBe(TRAIL_TILES.maxD);
  });

  const f = bakeTrailTiles([t1, t2])!;

  it('tiles only along the trails; a small atlas', () => {
    expect(f.dropped).toBe(0);
    const metres = [t1, t2].reduce((s, p) => s + p.slice(1).reduce((q, b, i) => q + Math.hypot(b.x - p[i]!.x, b.z - p[i]!.z), 0), 0);
    expect(f.tiles).toBeLessThan((metres / TRAIL_TILES.tileM) * 3);
    expect(f.tiles).toBeLessThan(f.gw * f.gh / 4); // sparse
    const worldBytes = (f.gw * TRAIL_TILES.tileM / TRAIL_TILES.texelM) * (f.gh * TRAIL_TILES.tileM / TRAIL_TILES.texelM);
    expect(f.atlas.length + f.index.length).toBeLessThan(worldBytes / 4);
  });

  it('sampled distance matches the exact distance near the trails (incl. across tile edges)', () => {
    let worst = 0, worstOff = 0, n = 0;
    for (const pts of [t1, t2]) for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!, b = pts[i]!, L = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
      for (let s = 0; s <= L; s += 0.37) for (const off of [0, 0.3, 0.55, 0.9, 1.4, 2.2]) {
        const x = a.x + ((b.x - a.x) * s) / L + nx * off, z = a.z + ((b.z - a.z) * s) / L + nz * off;
        const e = exact(x, z);
        if (e > TRAIL_TILES.maxD - TRAIL_TILES.texelM) continue;
        const err = Math.abs(sampleTrailTiles(f, x, z) - e);
        worst = Math.max(worst, err);
        if (e > 0.5) worstOff = Math.max(worstOff, err); // off the middle's crease
        n++;
      }
    }
    expect(n).toBeGreaterThan(5000);
    // the middle line is a crease in the field: bilinear over 0.5 m texels reads up to ~a half texel there; away from it, tight
    expect(worst).toBeLessThan(0.35);
    expect(worstOff).toBeLessThan(0.12);
  });

  it('on the trail it reads near 0; far away and off the grid it reads maxD', () => {
    expect(sampleTrailTiles(f, 120, 60)).toBeLessThan(0.3); // still well inside the trodden 0.55 m
    expect(sampleTrailTiles(f, 120, 120)).toBe(TRAIL_TILES.maxD);
    expect(sampleTrailTiles(f, -500, -500)).toBe(TRAIL_TILES.maxD);
    expect(sampleTrailTiles(f, 405, 20)).toBeCloseTo(TRAIL_TILES.maxD, 5);
  });
});
