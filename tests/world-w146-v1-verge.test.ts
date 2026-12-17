/**
 * WORLD W146 V1-VERGE — the verge profile across a path (client/src/render/world2/v1-verge.ts, pure): none on the trodden
 * strip, full just past its outer edge, back to plain meadow about a metre out; the GLSL carries the same numbers.
 */
import { describe, expect, it } from 'vitest';
import { V1_VERGE, V1_VERGE_PLANTS, VERGE_GLSL, vergeK, vergeNear, vergeSpots } from '../client/src/render/world2/v1-verge.ts';

describe('W146 v1 verge', () => {
  it('a band just past the trodden strip', () => {
    for (const out of [1.15, 1.55]) {
      expect(vergeK(0, out)).toBe(0); // the path middle
      expect(vergeK(out - 0.2, out)).toBe(0); // still trodden
      expect(vergeK(out + V1_VERGE.rise, out)).toBeCloseTo(1, 9); // full just past the edge
      expect(vergeK(out + V1_VERGE.width * 0.5, out)).toBeCloseTo(1, 9);
      expect(vergeK(out + V1_VERGE.width, out)).toBe(0); // plain meadow again
      expect(vergeK(out + 5, out)).toBe(0);
      let prev = 0, peak = 0;
      for (let d = 0; d <= out + 2; d += 0.01) { // rises once, falls once
        const v = vergeK(d, out);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
        if (v < prev - 1e-12) peak = Math.max(peak, 1);
        if (peak && v > prev + 1e-12) throw new Error(`verge rises again at ${d}`);
        prev = v;
      }
    }
  });

  it('the shader reads the same profile', () => {
    expect(VERGE_GLSL).toContain(`o + ${V1_VERGE.rise.toFixed(2)}`);
    expect(VERGE_GLSL).toContain(`o + ${V1_VERGE.width.toFixed(2)}`);
    expect(V1_VERGE.taller).toBeGreaterThan(0.2);
    expect(V1_VERGE.taller).toBeLessThan(0.8); // taller, not a hedge
  });

  it('verge clumps: both sides of a line, in its band, about one per stepM, deterministic, kept where allowed', () => {
    const line = { id: 'side-a', pts: [{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 80, z: 30 }], c0: 1.4, c1: 2.05 };
    const len = 40 + 50;
    const spots = vergeSpots([line], 7, () => true);
    expect(spots).toEqual(vergeSpots([line], 7, () => true));
    const per = spots.length / (2 * len);
    expect(per).toBeGreaterThan(0.8 / V1_VERGE_PLANTS.stepM);
    expect(per).toBeLessThan(1.25 / V1_VERGE_PLANTS.stepM);
    const segDist = (x: number, z: number) => Math.min(...[[0, 1], [1, 2]].map(([i, j]) => {
      const a = line.pts[i!]!, b = line.pts[j!]!, dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    }));
    let left = 0;
    for (const s of spots) {
      if (s.x < 40) { // the straight first leg: exactly in the band
        expect(Math.abs(s.z)).toBeGreaterThanOrEqual(line.c0 - 1e-9);
        expect(Math.abs(s.z)).toBeLessThanOrEqual(line.c1 + 1e-9);
        if (s.z > 0) left++;
      }
      expect(segDist(s.x, s.z)).toBeGreaterThan(line.c0 - 0.6); // (inside of the bend a little closer)
    }
    expect(left).toBeGreaterThan(10);
    expect(vergeSpots([line], 7, (x) => x > 40).every((s) => s.x > 40)).toBe(true);
    // near the hero: within drawM, nearest first, capped
    const many = Array.from({ length: 3000 }, (_, i) => ({ x: (i % 60) - 30, z: Math.floor(i / 60) - 25, s: 1, yaw: 0, tone: 0 }));
    const near = vergeNear(many, 0, 0);
    expect(near.length).toBeLessThanOrEqual(V1_VERGE_PLANTS.max);
    expect(Math.max(...near.map((q) => Math.hypot(q.x, q.z)))).toBeLessThanOrEqual(V1_VERGE_PLANTS.drawM);
  });
});
