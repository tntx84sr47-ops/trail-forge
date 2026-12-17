import { describe, expect, it } from 'vitest';
import {
  V1_TRAMPLE, TrampleMemory, PlantGrid, bendAt, trampleAgeK, trampleDistK,
} from '../client/src/render/world2/v1-trample-core';

describe('W147 V1-TRAMPLE core', () => {
  it('a footfall holds plants flat, then they stand back up', () => {
    expect(trampleAgeK(0)).toBe(1);
    expect(trampleAgeK(V1_TRAMPLE.holdS - 0.1)).toBe(1);
    const mid = trampleAgeK(V1_TRAMPLE.holdS + V1_TRAMPLE.riseS / 2);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.7);
    expect(trampleAgeK(V1_TRAMPLE.holdS + V1_TRAMPLE.riseS + 1)).toBe(0);
    for (let a = 0; a < 70; a += 0.5) expect(trampleAgeK(a + 0.5)).toBeLessThanOrEqual(trampleAgeK(a));
  });

  it('only plants near the footfall bend', () => {
    expect(trampleDistK(0)).toBe(1);
    expect(trampleDistK(V1_TRAMPLE.core)).toBe(1);
    expect(trampleDistK(V1_TRAMPLE.radius)).toBe(0);
    expect(trampleDistK(2)).toBe(0);
  });

  it('records a footfall every stepM moved, and none on a teleport', () => {
    const m = new TrampleMemory();
    expect(m.walk('hero', 0, 0, 0)).toBe(false);
    expect(m.walk('hero', 0.1, 0, 0.1)).toBe(false);
    expect(m.walk('hero', 0.5, 0, 0.2)).toBe(true);
    expect(m.pts[0]).toMatchObject({ x: 0.5, z: 0, hx: 1, hz: 0 });
    expect(m.walk('hero', 50, 0, 0.3)).toBe(false); // teleport
    expect(m.walk('adam', 3, 3, 0.3)).toBe(false); // first sample of another walker
    expect(m.pts).toHaveLength(1);
    m.prune(0.2 + V1_TRAMPLE.holdS + V1_TRAMPLE.riseS + 1);
    expect(m.pts).toHaveLength(0);
  });

  it('plants on the track fall forward, plants beside it lean out of it', () => {
    const m = new TrampleMemory();
    for (let x = 0; x <= 4; x += 0.4) m.add({ x, z: 0, t: 0, hx: 1, hz: 0 });
    const on = bendAt(m.pts, 2, 0, 1);
    expect(on.k).toBeCloseTo(1, 5);
    expect(on.dx).toBeCloseTo(1, 5);
    const left = bendAt(m.pts, 2, 0.4, 1);
    expect(left.k).toBeGreaterThan(0.3);
    expect(left.dz).toBeGreaterThan(0.4); // out to +z
    const right = bendAt(m.pts, 2, -0.4, 1);
    expect(right.dz).toBeLessThan(-0.4);
    expect(bendAt(m.pts, 2, 1.5, 1).k).toBe(0);
    expect(bendAt(m.pts, 2, 0, 200).k).toBe(0); // stood back up
  });

  it('the grid finds exactly the plants within radius of a footfall', () => {
    const xs: number[] = [], zs: number[] = [];
    for (let i = 0; i < 400; i++) { xs.push(((i * 37) % 97) / 4 - 12); zs.push(((i * 53) % 89) / 4 - 11); }
    const g = new PlantGrid(xs, zs, xs.length);
    const pts = [{ x: 0.3, z: -0.2, t: 0, hx: 1, hz: 0 }, { x: -6.1, z: 4, t: 0, hx: 0, hz: 1 }];
    const out = new Set<number>();
    g.near(pts, out);
    const want = xs.map((x, i) => i).filter((i) => pts.some((p) => Math.hypot(xs[i] - p.x, zs[i] - p.z) < V1_TRAMPLE.radius));
    expect([...out].sort((a, b) => a - b)).toEqual(want);
  });
});
