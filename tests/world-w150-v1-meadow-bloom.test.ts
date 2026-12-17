import { describe, expect, it } from 'vitest';
import { MeadowCells } from '../client/src/render/world2/v1-meadow-ring-core';
import {
  V1_BLOOM, bladeTint, cellFlowers, driftAt, kindAt, patchNoise, valueNoise, type RingFlower,
} from '../client/src/render/world2/v1-meadow-bloom-core';

describe('W150 V1-MEADOW-BLOOM core', () => {
  it('the noise is smooth, 0..1 and the same every time', () => {
    for (let i = 0; i < 200; i++) {
      const x = i * 0.37 - 30, z = i * 0.53 + 4;
      const v = patchNoise(x, z, 9, 42);
      expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1);
      expect(Math.abs(patchNoise(x + 0.05, z, 9, 42) - v)).toBeLessThan(0.03); // no jumps at 5 cm
    }
    expect(valueNoise(3.3, 7.1, 5)).toBe(valueNoise(3.3, 7.1, 5));
  });

  it('blade colours come in patches: fresh, dry and straw, drier in the dry season', () => {
    const share = (season: 'wet' | 'dry') => {
      let dry = 0, n = 0;
      for (let x = -200; x < 200; x += 2.5) for (let z = -200; z < 200; z += 2.5) {
        const c = bladeTint(x, z, season, 42, 0.5);
        if (c[2] < 0.8) dry++; // blue drops in dry and straw grass
        n++;
      }
      return dry / n;
    };
    const wet = share('wet'), dry = share('dry');
    expect(wet).toBeGreaterThan(0.03);
    expect(wet).toBeLessThan(0.4);
    expect(dry).toBeGreaterThan(wet + 0.15);
    const f = bladeTint(0, 0, 'wet', 42, 0.5), j0 = bladeTint(0, 0, 'wet', 42, 0), j1 = bladeTint(0, 0, 'wet', 42, 1);
    expect(j1[1] / f[1]).toBeCloseTo(1 + V1_BLOOM.jitter, 5);
    expect(j0[1] / f[1]).toBeCloseTo(1 - V1_BLOOM.jitter, 5);
  });

  it('flowers grow in drifts of one kind; fewer in the dry season; all three kinds somewhere', () => {
    let wet = 0, dry = 0, cellsWith = 0;
    const kinds = new Set<string>();
    for (let cx = -150; cx < 150; cx++) for (let cz = -40; cz < 40; cz += 2) {
      const f = cellFlowers(cx, cz, 42, 'wet');
      wet += f.length; dry += cellFlowers(cx, cz, 42, 'dry').length;
      if (f.length) { cellsWith++; expect(new Set(f.map((x) => x.kind)).size).toBe(1); kinds.add(f[0].kind); }
      if (driftAt(cx + 0.5, cz + 0.5, 42) === 0) expect(f).toHaveLength(0);
      for (const x of f) { expect(x.x).toBeGreaterThanOrEqual(cx); expect(x.x).toBeLessThan(cx + 1); }
    }
    const cells = 300 * 40;
    expect(cellsWith / cells).toBeGreaterThan(0.1); // drifts here and there …
    expect(cellsWith / cells).toBeLessThan(0.6); // … not a carpet
    expect(dry).toBeLessThan(wet * 0.5);
    expect([...kinds].sort()).toEqual(['buttercup', 'clover', 'daisy']);
    expect(kindAt(10.2, 3.3, 42)).toBe(kindAt(10.2, 3.3, 42));
    expect(cellFlowers(5, 6, 42, 'wet')).toEqual(cellFlowers(5, 6, 42, 'wet'));
  });

  it('the ring cache takes a flower generator and can be cleared (season change)', () => {
    let season: 'wet' | 'dry' = 'wet';
    const cells = new MeadowCells<RingFlower>(42, 0, () => true, (cx, cz) => cellFlowers(cx, cz, 42, season));
    let a = 0; cells.ring(0, 0, 5000, () => a++);
    season = 'dry';
    let same = 0; cells.ring(0, 0, 5000, () => same++);
    expect(same).toBe(a); // cached: no change until cleared
    cells.clear();
    let b = 0; cells.ring(0, 0, 5000, () => b++);
    expect(b).toBeLessThan(a);
  });
});
