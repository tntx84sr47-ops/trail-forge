import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { V1_LIE, bakeLie, meadowTint, patchNoise, sampleLie } from '../shared/world/v1-meadow-lie.ts';

describe('W120 MEADOW-MACRO: the lie of the land paints the family meadow', () => {
  it('a hollow reads as a hollow, a crest as a crest, a sun-facing slope as sunny', () => {
    // a bowl at (0, 0) and a knoll at (200, 0) on flat ground, plus a long slope falling toward the sun further out
    const h = (x: number, z: number) => {
      const bowl = -3 * Math.exp(-(x * x + z * z) / (2 * 18 * 18));
      const knoll = 3 * Math.exp(-((x - 200) ** 2 + z * z) / (2 * 18 * 18));
      const slope = x < -300 ? -(x * V1_LIE.sunDir[0] + z * V1_LIE.sunDir[1]) * 0.1 : 0;
      return bowl + knoll + slope;
    };
    const f = bakeLie(h, 9001, 'w120');
    expect(sampleLie(f, 0, 0).lie).toBeLessThan(-0.5);
    expect(sampleLie(f, 200, 0).lie).toBeGreaterThan(0.5);
    expect(Math.abs(sampleLie(f, 500, 500).lie)).toBeLessThan(0.05);
    expect(sampleLie(f, -500, 0).sun).toBeGreaterThan(0.5);
  });
  it('hollows are greener and darker, crests drier (more red), never lighter in green beyond a few %', () => {
    const h = (x: number, z: number) => -3 * Math.exp(-(x * x + z * z) / (2 * 18 * 18)) + 3 * Math.exp(-((x - 200) ** 2 + z * z) / (2 * 18 * 18));
    const f = bakeLie(h, 9002, 'w120');
    const a = new Float32Array(3), b = new Float32Array(3);
    meadowTint(f, 0, 0, a, 0);
    meadowTint(f, 200, 0, b, 0);
    expect(a[0]!).toBeLessThan(b[0]!); // the hollow has less red (lusher)
    expect(a[1]!).toBeLessThanOrEqual(b[1]! + 1e-6);
    for (const t of [a, b]) for (const c of t) { expect(c).toBeGreaterThan(0.3); expect(c).toBeLessThan(2.5); }
  });
  it('field patches are smooth and deterministic', () => {
    expect(patchNoise(10, 20, 220, 1)).toBe(patchNoise(10, 20, 220, 1));
    expect(Math.abs(patchNoise(10, 20, 220, 1) - patchNoise(12, 21, 220, 1))).toBeLessThan(0.05);
  });
  it('a real family world: the tint spreads (not a lawn) and bakes fast enough', () => {
    const g = createGame({ seed: 42, worldV: 1, mapId: 'moontrail' } as never);
    const t0 = performance.now();
    const f = bakeLie(g.heightAt, 42, 'moontrail');
    expect(performance.now() - t0).toBeLessThan(1500);
    const o = new Float32Array(3);
    let lo = Infinity, hi = -Infinity;
    for (let x = -400; x <= 400; x += 16) for (let z = -400; z <= 400; z += 16) { meadowTint(f, x, z, o, 0); lo = Math.min(lo, o[0]!); hi = Math.max(hi, o[0]!); }
    expect(hi - lo).toBeGreaterThan(0.4);
  });
});
