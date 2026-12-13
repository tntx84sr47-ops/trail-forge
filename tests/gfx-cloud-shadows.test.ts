/**
 * GFX-5 cloud shadows: pure rules (client/src/render/cloud-shadows-model.ts, no three.js).
 */
import { describe, expect, it } from 'vitest';
import {
  advance, CLOUD_SCALE, cloudParsGlsl, cloudsOn, cloudTarget, dayFactor, DIR_ANCHOR, easeParams, PERIOD, shadeAt, SUN_ANCHOR, SUN_GLSL, vnoise, WORLD_POS_GLSL,
} from '../client/src/render/cloud-shadows-model.ts';

const grid = (f: (x: number, z: number) => number) => {
  const v: number[] = [];
  for (let x = -600; x <= 600; x += 7) for (let z = -600; z <= 600; z += 7) v.push(f(x, z));
  return v;
};

describe('GFX-5 cloud shadows', () => {
  it('noise stays in [0,1] and repeats with the lattice period (offsets wrap without a jump)', () => {
    for (const [x, y] of [[0.3, 0.7], [12.5, 3.25], [200.1, 77.7]]) {
      const n = vnoise(x!, y!);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1);
      expect(Math.abs(vnoise(x! + PERIOD, y!) - n)).toBeLessThan(1e-6);
    }
  });

  it('clear noon: part of the land in shade, never black; rain covers more', () => {
    const off = { x: 17.3, y: 41.9 };
    const clear = grid((x, z) => shadeAt(x, z, off, cloudTarget('clear', 0.5)));
    const rain = grid((x, z) => shadeAt(x, z, off, cloudTarget('rain', 0.5)));
    const shaded = (v: number[]) => v.filter((s) => s < 0.85).length / v.length;
    expect(Math.min(...clear)).toBeGreaterThan(0.3); // a cloud takes at most ~60 % of the sun, ambient stays anyway
    expect(shaded(clear)).toBeGreaterThan(0.1);
    expect(shaded(clear)).toBeLessThan(0.6); // mostly sunny
    expect(shaded(rain)).toBeGreaterThan(shaded(clear) + 0.15);
  });

  it('no shade at night or with a very low sun; full at noon', () => {
    expect(cloudTarget('clear', 0.9).strength).toBe(0);
    expect(cloudTarget('clear', 0.1).strength).toBe(0);
    expect(cloudTarget('clear', 0.27).strength).toBeLessThan(cloudTarget('clear', 0.5).strength);
    expect(dayFactor(0.5)).toBeCloseTo(1);
    expect(cloudTarget('nonsense', 0.5)).toEqual(cloudTarget('clear', 0.5));
  });

  it('weather changes roll in smoothly; the pattern drifts with the wind and wraps', () => {
    const a = easeParams({ cover: 0.4, strength: 0.6 }, { cover: 0.8, strength: 0.6 }, 1 / 60);
    expect(a.cover).toBeGreaterThan(0.4);
    expect(a.cover).toBeLessThan(0.41);
    const o1 = advance({ x: 10, y: 10 }, 0.4, 1);
    const o2 = advance({ x: 10, y: 10 }, 0.9, 1);
    expect(o1.x).toBeLessThan(10); // moves with +x wind
    expect(10 - o2.x).toBeGreaterThan(10 - o1.x); // stronger wind, faster
    expect((10 - o1.x) / CLOUD_SCALE).toBeCloseTo(1.6 + 6 * 0.4, 5); // metres per second
    const w = advance({ x: 0.001, y: 0.001 }, 0.5, 1);
    expect(w.x).toBeGreaterThan(PERIOD - 1);
  });

  it('GLSL: one uniform, the same constants, the sun-only injection; ?clouds=0 off', () => {
    const g = cloudParsGlsl();
    expect(g).toContain('uniform vec4 tfCloud;');
    expect(g).toContain(String(CLOUD_SCALE));
    expect(g).toContain(`${PERIOD}.0`);
    expect(SUN_GLSL).toContain('#if UNROLLED_LOOP_INDEX == 0');
    expect(WORLD_POS_GLSL).toContain('transpose( mat3( viewMatrix ) )');
    expect(DIR_ANCHOR).toContain('NUM_DIR_LIGHTS');
    expect(SUN_ANCHOR).toContain('RE_Direct(');
    expect(cloudsOn('')).toBe(true);
    expect(cloudsOn('?clouds=0')).toBe(false);
  });
});
