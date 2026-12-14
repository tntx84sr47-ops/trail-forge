import { describe, expect, it } from 'vitest';
import { createReliefJob, elevationTint, FLAT_LIT, hillshade, shadeRelief } from '../shared/world/map-relief.ts';
import { createHeightContext } from '../shared/terrain.ts';

/** WORLD MAP-REAL: the relief base of the v2 world map — sliced sampling, hillshade, tint, contours, water. */
const B = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const lum = (px: Uint8ClampedArray, n: number, i: number, j: number): number => {
  const p = (j * n + i) * 4;
  return 0.2126 * px[p]! + 0.7152 * px[p + 1]! + 0.0722 * px[p + 2]!;
};

describe('WORLD MAP-REAL relief', () => {
  it('samples the grid in time-boxed slices and ends with every corner filled', () => {
    let calls = 0;
    const job = createReliefJob((x, z) => (calls++, x * 0.1 + z * 0.05), B, 32);
    let t = 0;
    const now = () => (t += 1); // every call to now() = 1 ms
    let slices = 0;
    while (!job.step(4, now)) slices++;
    expect(slices).toBeGreaterThan(3);
    expect(job.done).toBe(true);
    expect(calls).toBe(33 * 33);
    expect(job.grid.h[33 * 33 - 1]).toBeCloseTo(100 * 0.1 + 100 * 0.05);
  });

  it('hillshade: flat ground = FLAT_LIT, a slope facing the NW light is lighter than one facing SE', () => {
    expect(hillshade(0, 0)).toBeCloseTo(FLAT_LIT);
    // ground rising towards +x,+z (SE) faces NW (up-left on the map, where the light comes from)
    expect(hillshade(0.5, 0.5)).toBeGreaterThan(FLAT_LIT);
    expect(hillshade(-0.5, -0.5)).toBeLessThan(FLAT_LIT);
  });

  it('elevation tint runs from meadow green to snowy white', () => {
    const low = elevationTint(0);
    const top = elevationTint(400);
    expect(low[1]).toBeGreaterThan(low[0]); // green dominates the lowland
    expect(Math.min(...top)).toBeGreaterThan(220); // white tops
  });

  it('shades a hill: lit NW side, dark SE side, a contour ring, flat ground keeps its colour, water is blue', () => {
    const n = 64;
    const job = createReliefJob((x, z) => 40 * Math.exp(-(x * x + z * z) / 1800), B, n);
    job.step(1e9);
    const px = shadeRelief(job.grid, { waterLevel: 0, contour: 10, grain: 0, isWater: () => true });
    const c = n / 2;
    expect(lum(px, n, c - 6, c - 6)).toBeGreaterThan(lum(px, n, c + 6, c + 6) + 20);
    // never darker than the clamp (0.55 of its tint, before contour lines)
    expect(lum(px, n, c + 6, c + 6)).toBeGreaterThan(0.4 * lum(px, n, 0, 0));
    // flat far corner = plain elevation tint (k = 1)
    const t0 = elevationTint(job.grid.h[0]!);
    expect(px[0]).toBeCloseTo(t0[0], -1);
    // somewhere along the slope a contour line darkens a cell compared with its neighbours on the same ring
    let rings = 0;
    for (let i = c; i < n - 1; i++) if (lum(px, n, i, c) < lum(px, n, i - 1, c) * 0.95 && lum(px, n, i, c) < lum(px, n, i + 1, c) * 0.95) rings++;
    expect(rings).toBeGreaterThan(0);
    // a basin below the water level inside the water area is blue
    const pit = createReliefJob(() => -3, B, 8);
    pit.step(1e9);
    const w = shadeRelief(pit.grid, { waterLevel: 0, isWater: () => true });
    expect(w[2]).toBeGreaterThan(w[0]!);
  });

  it('row slices produce the same pixels as one pass', () => {
    const n = 32;
    const job = createReliefJob((x, z) => 20 * Math.sin(x / 30) * Math.cos(z / 25), B, n);
    job.step(1e9);
    const all = shadeRelief(job.grid, { waterLevel: 0 });
    const part = new Uint8ClampedArray(n * n * 4);
    for (let j = 0; j < n; j += 5) shadeRelief(job.grid, { waterLevel: 0 }, part, j, j + 5);
    expect(Array.from(part)).toEqual(Array.from(all));
  });

  it('the real v2 world: the ridge stands out (rock / snow tones) and the relief has real contrast', () => {
    const c = createHeightContext(42, 'moontrail', 2);
    const w = c.world2!;
    const job = createReliefJob((x, z) => w.heightAt(x, z), w.bounds, 64);
    job.step(1e9);
    const px = shadeRelief(job.grid, { waterLevel: c.waterLevel, grain: 0 });
    const ls: number[] = [];
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) ls.push(lum(px, 64, i, j));
    const m = ls.reduce((a, b) => a + b, 0) / ls.length;
    const sd = Math.sqrt(ls.reduce((a, b) => a + (b - m) ** 2, 0) / ls.length);
    expect(sd).toBeGreaterThan(10);
    expect(Math.max(...job.grid.h)).toBeGreaterThan(150); // a real mountain in the data
  });
});
