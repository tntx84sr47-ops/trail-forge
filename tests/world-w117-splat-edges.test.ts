/**
 * WORLD W117 SPLAT-EDGES — the ground's patch borders are natural, not the terrain grid's staircase. The pure part
 * (client/src/render/world2/splat-edge.ts): the band noise is deterministic, smooth (no steps between neighbouring metres),
 * centred and bounded, and it really bends a height band's border (a flat band edge becomes a wandering line); the
 * ground shader keeps the band blend and the per-pixel warp (source guards: root tests must not import three).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SPLAT_EDGE, splatBandNoise } from '../client/src/render/world2/splat-edge.ts';

describe('W117 splat edges', () => {
  it('band noise: deterministic, bounded, centred, smooth', () => {
    let sum = 0, n = 0, maxStep = 0, lo = Infinity, hi = -Infinity;
    for (let x = -500; x <= 500; x += 7.3) for (let z = -500; z <= 500; z += 6.1) {
      const v = splatBandNoise(x, z);
      expect(splatBandNoise(x, z)).toBe(v);
      lo = Math.min(lo, v); hi = Math.max(hi, v);
      sum += v; n++;
      maxStep = Math.max(maxStep, Math.abs(splatBandNoise(x + 1, z) - v), Math.abs(splatBandNoise(x, z + 1) - v));
    }
    expect(lo).toBeGreaterThanOrEqual(-1);
    expect(hi).toBeLessThanOrEqual(1);
    expect(hi - lo).toBeGreaterThan(0.8); // it does move the bands
    expect(Math.abs(sum / n)).toBeLessThan(0.08);
    expect(maxStep).toBeLessThan(0.2); // smooth: a metre never jumps
  });

  it('a band border on sloping ground bends instead of running straight', () => {
    // ground rising 0.1 m per metre in x: the plain 16 m band edge is the straight line x = 160; with the noise it wanders
    const edge = (z: number): number => {
      for (let x = 100; x < 220; x += 0.25) if (x * 0.1 + splatBandNoise(x, z) * SPLAT_EDGE.bandM >= 16) return x;
      return NaN;
    };
    const xs: number[] = [];
    for (let z = 0; z < 200; z += 5) xs.push(edge(z));
    expect(xs.every((x) => isFinite(x))).toBe(true);
    const spread = Math.max(...xs) - Math.min(...xs);
    expect(spread).toBeGreaterThan(6); // metres of wander
    expect(spread).toBeLessThan(2 * SPLAT_EDGE.bandM / 0.1 + 1); // never more than the band amplitude allows
  });

  it('the ground shader keeps the band blend and the pixel warp', () => {
    const src = readFileSync(new URL('../client/src/render/terrain.ts', import.meta.url), 'utf8');
    expect(src).toContain('splatBandNoise(x, z) * SPLAT_EDGE.bandM');
    expect(src).toContain('W117 SPLAT-EDGES: patch borders wander');
    expect(src).not.toContain('y >= 16 ? 0.18'); // the old hard band is gone
  });
});
