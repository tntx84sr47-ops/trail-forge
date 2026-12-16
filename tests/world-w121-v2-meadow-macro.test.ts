import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { V1_LIE, bakeLie, macroOnRegion, meadowOn, meadowTint } from '../shared/world/v1-meadow-lie.ts';
import { SampleCache, type Sampler } from '../client/src/render/world2/terrain-graded.ts';

describe('W121 V2-MEADOW-MACRO: the W120 rules on the v2 region grass', () => {
  const c = createHeightContext(42, 'moontrail', 2);
  const lie = bakeLie((x, z) => c.heightAt(x, z), 42, 'moontrail', 1100, V1_LIE.texelV2);
  it('a meadow spot takes the full macro tint, a rock / dune spot keeps its own colour', () => {
    const m = new Float32Array(3);
    meadowTint(lie, 120, -80, m, 0);
    const grass = Float32Array.from([1.14, 1.06, 0.7]);
    macroOnRegion(lie, 120, -80, 0, 0, grass, 0);
    expect(grass[0]).toBeCloseTo(1.14 * m[0]!, 5);
    const ridge = Float32Array.from([0.88, 0.92, 0.84]);
    macroOnRegion(lie, 120, -80, 0.55, 0.1, ridge, 0);
    expect(Array.from(ridge)).toEqual(Array.from(Float32Array.from([0.88, 0.92, 0.84])));
  });
  it('the graded mesh sample cache applies it (main thread and worker share this code)', () => {
    const base: Sampler = { heightAt: (x, z) => c.heightAt(x, z), regionAt: (x, z) => c.world2!.regionAt(x, z), waterLevel: c.waterLevel, lake: c.lake };
    const off = new SampleCache(base);
    const on = new SampleCache({ ...base, lie });
    let diff = 0;
    for (let x = -600; x <= 600; x += 60) for (let z = -600; z <= 600; z += 60) {
      const a = off.get(x, z), b = on.get(x, z);
      diff = Math.max(diff, Math.abs(off.values()[a + 1]! - on.values()[b + 1]!));
      expect(on.values()[b]).toBe(off.values()[a]); // heights untouched
    }
    expect(diff).toBeGreaterThan(0.2);
  });
  it('?meadow=0 turns it off', () => {
    expect(meadowOn('?world=2&meadow=0')).toBe(false);
    expect(meadowOn('?world=2')).toBe(true);
  });
});
