import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import {
  axisOffsets,
  buildGraded,
  GRADED_BANDS,
  gradedIndex,
  morphFrom,
  SampleCache,
  snapCentre,
  snapOf,
  type Sampler,
  type Tier,
} from '../client/src/render/world2/terrain-graded.ts';

const HALF = 1100;
const TIERS: Tier[] = ['low', 'medium', 'high', 'ultra'];
/** Old uniform v2 grid: (seg + 1)^2 vertices, seg = 160 / 240 / 360, with high as the ultra reference. */
const OLD_VERTS: Record<Tier, number> = { low: 161 ** 2, medium: 241 ** 2, high: 361 ** 2, ultra: 361 ** 2 };

const ctx = createHeightContext(42, 'moontrail', 2);
const sampler: Sampler = { heightAt: ctx.heightAt, regionAt: (x, z) => ctx.world2!.regionAt(x, z), waterLevel: ctx.waterLevel, lake: ctx.lake };

describe('W6 graded terrain grid', () => {
  it('every tier covers the world from any centre, bands start on their own lattice, and has fewer vertices than the old grid', () => {
    for (const t of TIERS) {
      const bands = GRADED_BANDS[t];
      const off = axisOffsets(bands);
      expect(off[off.length - 1]!, t).toBeGreaterThanOrEqual(2 * HALF);
      const snap = snapOf(bands);
      let start = 0;
      for (const b of bands) {
        expect(start % b.step, `${t} band ${b.step}`).toBe(0);
        expect(snap % b.step).toBe(0);
        start += b.step * b.count;
      }
      expect(off.length ** 2, t).toBeLessThan(OLD_VERTS[t]);
      console.log(`W6 ${t}: ${off.length}^2 = ${off.length ** 2} vertices (old uniform ${OLD_VERTS[t]}), near step ${bands[0]!.step} m (old ${(2 * HALF / (Math.sqrt(OLD_VERTS[t]) - 1)).toFixed(1)} m)`);
    }
  });

  it('vertices are exact heightAt samples on a fixed world lattice (no swimming after a recentre)', () => {
    const bands = GRADED_BANDS.medium;
    const cache = new SampleCache(sampler);
    const a = buildGraded(bands, snapCentre(130, bands), snapCentre(-75, bands), HALF, cache, sampler);
    const b = buildGraded(bands, snapCentre(130 + 40, bands), snapCentre(-75, bands), HALF, cache, sampler);
    const near = new Map<string, number>();
    for (let v = 0; v < a.n * a.n; v++) {
      const x = a.pos[v * 3]!;
      const z = a.pos[v * 3 + 2]!;
      if (v % 97 === 0) expect(a.pos[v * 3 + 1]).toBeCloseTo(ctx.heightAt(x, z), 4);
      if (Math.abs(x - 150) < 60 && Math.abs(z + 75) < 60) near.set(`${x},${z}`, a.pos[v * 3 + 1]!);
    }
    // the near 4 m lattice: every vertex of the second grid near the camera is one of the first grid's, same height
    let shared = 0;
    for (let v = 0; v < b.n * b.n; v++) {
      const k = `${b.pos[v * 3]},${b.pos[v * 3 + 2]}`;
      const x = b.pos[v * 3]!;
      const z = b.pos[v * 3 + 2]!;
      if (Math.abs(x - 150) < 20 && Math.abs(z + 75) < 20) {
        expect(near.has(k), k).toBe(true);
        expect(b.pos[v * 3 + 1]).toBe(near.get(k));
        shared++;
      }
    }
    expect(shared).toBeGreaterThan(50);
    expect(cache.hits).toBeGreaterThan(cache.misses * 0.5); // the recentre reused most samples
  });

  it('morphFrom: the old surface under the new grid — exact where vertices coincide, between the neighbours elsewhere', () => {
    const bands = GRADED_BANDS.low;
    const cache = new SampleCache(sampler);
    const a = buildGraded(bands, 0, 0, HALF, cache, sampler);
    const same = morphFrom(a, a);
    for (let v = 0; v < a.n * a.n; v++) expect(same[v]).toBeCloseTo(a.pos[v * 3 + 1]!, 4);
    const b = buildGraded(bands, 64, -128, HALF, cache, sampler);
    const from = morphFrom(a, b);
    let lo = Infinity;
    let hi = -Infinity;
    for (let v = 0; v < a.n * a.n; v++) {
      lo = Math.min(lo, a.pos[v * 3 + 1]!);
      hi = Math.max(hi, a.pos[v * 3 + 1]!);
    }
    for (let v = 0; v < b.n * b.n; v++) {
      expect(from[v]!).toBeGreaterThanOrEqual(lo - 1e-3);
      expect(from[v]!).toBeLessThanOrEqual(hi + 1e-3);
    }
  });

  it('triangles face up, normals point up, splat weights sum to at most 1, edges clamp to the world', () => {
    const bands = GRADED_BANDS.low;
    const g = buildGraded(bands, 1088, -1088, HALF, new SampleCache(sampler), sampler);
    for (let v = 0; v < g.n * g.n; v++) {
      expect(Math.abs(g.pos[v * 3]!)).toBeLessThanOrEqual(HALF);
      expect(g.nor[v * 3 + 1]!).toBeGreaterThan(0);
      expect(g.splat[v * 3]! + g.splat[v * 3 + 1]! + g.splat[v * 3 + 2]!).toBeLessThanOrEqual(256);
    }
    const idx = gradedIndex(g.n);
    expect(idx).toBeInstanceOf(Uint16Array);
    const p = g.pos;
    let up = 0;
    let flat = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t]!, idx[t + 1]!, idx[t + 2]!];
      const ux = p[b * 3]! - p[a * 3]!;
      const uz = p[b * 3 + 2]! - p[a * 3 + 2]!;
      const vx = p[c * 3]! - p[a * 3]!;
      const vz = p[c * 3 + 2]! - p[a * 3 + 2]!;
      const ny = uz * vx - ux * vz; // y of (b - a) x (c - a)
      if (Math.abs(ny) < 1e-6) flat++; // clamped past the world edge
      else if (ny > 0) up++;
    }
    expect(up + flat).toBe(idx.length / 3);
  });
});
