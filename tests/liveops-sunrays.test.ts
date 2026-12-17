import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MIRAGE, RAYS, airK, antiK, mirageK, mirageSeg, rayPattern, raysK, sunDir, sunraysOff } from '../client/src/render/sunrays-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-SUNRAYS', () => {
  it('K1/K2 rays only at low sun, strongest around sunset and sunrise, gone at night and by day', () => {
    expect(raysK(0.5, 'clear')).toBe(0);
    expect(raysK(0.0, 'clear')).toBe(0);
    expect(raysK(0.75, 'clear')).toBeCloseTo(1);
    expect(raysK(0.25, 'clear')).toBeCloseTo(1);
    expect(raysK(0.755, 'clear')).toBeGreaterThan(0.9); // twilight rays from below the horizon
    expect(raysK(0.8, 'clear')).toBe(0);
    expect(raysK(0.725, 'clear')).toBeGreaterThan(0);
    expect(raysK(0.7, 'clear')).toBe(0); // the sun is still ~18° up
    expect(antiK(0.75, 'clear')).toBeCloseTo(RAYS.anti);
    expect(raysK(0.75, 'storm')).toBe(0);
    expect(raysK(0.75, 'rain')).toBeLessThan(raysK(0.75, 'fog'));
    expect(airK('clear')).toBe(1);
    for (let t = 0.6; t < 0.85; t += 0.001) expect(Math.abs(raysK(t + 0.001, 'clear') - raysK(t, 'clear'))).toBeLessThan(0.12);
  });

  it('K3 mirage: hot dry clear afternoons only; only on far flat ground about level with the camera', () => {
    expect(mirageK(0.58, 'clear', 'dry')).toBe(1);
    expect(mirageK(0.58, 'clear', 'wet')).toBeLessThan(0.5);
    expect(mirageK(0.58, 'fog', 'dry')).toBe(0);
    expect(mirageK(0.35, 'clear', 'dry')).toBe(0);
    expect(mirageK(0.8, 'clear', 'dry')).toBe(0);
    expect(mirageSeg(0, 0, 0)).toBe(1);
    expect(mirageSeg(MIRAGE.maxRise + 1, 0, 0)).toBe(0); // a hill out there: no
    expect(mirageSeg(0, 0, MIRAGE.maxSpread + 1)).toBe(0); // rough ground: no
    expect(mirageSeg(-80, 0, 0)).toBe(0); // far below (looking off a mountain): no
  });

  it('the sun direction follows sky.ts (east at dawn, west at dusk, up at noon); the ray pattern is bounded and varied', () => {
    expect(sunDir(0.25)[0]).toBeGreaterThan(0.9);
    expect(sunDir(0.75)[0]).toBeLessThan(-0.9);
    expect(sunDir(0.5)[1]).toBeGreaterThan(0.9);
    let lit = 0, dark = 0;
    for (let b = -Math.PI; b < Math.PI; b += 0.01) {
      const p = rayPattern(b, 1);
      expect(Math.abs(p)).toBeLessThanOrEqual(1);
      if (p > 0.3) lit++;
      if (p < -0.3) dark++;
    }
    expect(lit).toBeGreaterThan(40);
    expect(dark).toBeGreaterThan(40);
    expect(rayPattern(0.3, 1)).toBe(rayPattern(0.3, 1));
  });

  it('the GLSL ray pattern mirrors the model (same hash, octaves and contrast)', () => {
    const src = read('render/sunrays.ts');
    expect(src).toContain('n1(b*7.)*.65 + n1(b*19.)*.35');
    expect(src).toContain('(v - .5)*2.4');
    expect(src).toContain('(k + uSeed*17.3)*127.1');
  });

  it('?sunrays=0, budget and wiring: ≤2 draws, 0 lights, 3 marked hooks', () => {
    expect(sunraysOff('?sunrays=0')).toBe(true);
    expect(sunraysOff('?a=1&sunrays=0')).toBe(true);
    expect(sunraysOff('?sunrays=1')).toBe(false);
    const src = read('render/sunrays.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(2);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-SUNRAYS/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-SUNRAYS/);
  });
});
