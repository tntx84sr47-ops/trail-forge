import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CA, CAUSTICS_GLSL, causticI, causticsOff, depthK, farK, focusA, omega, rippleW, steep, sunK } from '../client/src/render/caustics-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
/** mean and spread of the bed light over a 20 x 4 m patch */
const field = (D: number, str: number, fp = 0) => {
  let n = 0, m = 0, m2 = 0, hi = 0;
  for (let x = 0; x < 20; x += 0.031) for (let z = 0; z < 4; z += 0.037) {
    const I = causticI(x, z, 3.3, D, steep(str), 1, 0, fp);
    n++; m += I; m2 += I * I; if (I > 2) hi++;
  }
  m /= n;
  return { mean: m, std: Math.sqrt(m2 / n - m * m), hi: hi / n };
};

describe('LIVEOPS GFX-CAUSTICS', () => {
  it('K1 flat water or a wet rim: no net', () => {
    expect(causticI(3, 4, 1, 1, 0, 1, 0)).toBeCloseTo(1, 9);
    expect(causticI(3, 4, 1, 0, steep(1), 1, 0)).toBeCloseTo(1, 9);
    expect(field(0.15, 0).std).toBeLessThan(0.08);
  });

  it('K2 the net sharpens with depth and wind, then holds at the just-focused web (the light stays near its mean)', () => {
    const a = field(0.3, 0.4), b = field(0.6, 0.4), c = field(1.2, 0.4), d = field(2.5, 0.4);
    expect(a.std).toBeLessThan(b.std);
    expect(b.std).toBeLessThan(c.std);
    expect(Math.abs(d.std - c.std)).toBeLessThan(0.15); // capped: no blow-up past the focus
    expect(d.mean).toBeLessThan(1.5);
    expect(c.hi).toBeGreaterThan(0.05); // bright focused lines on a real share of the bed
    expect(field(0.6, 0).std).toBeLessThan(field(0.6, 1).std); // more wind, more net
    expect(focusA(5, steep(1))).toBeLessThan(5 * (1 - 1 / CA.n));
  });

  it('K3 ripples finer than a pixel fade; at a big footprint the bed goes flat; capillary-gravity dispersion', () => {
    for (const k of CA.k) {
      expect(rippleW(k, 0)).toBe(1);
      expect(rippleW(k, 0.01)).toBeGreaterThanOrEqual(rippleW(k, 0.05));
    }
    expect(rippleW(30, 1)).toBe(0);
    expect(field(1.2, 0.6, 2).std).toBeLessThan(0.01);
    expect(omega(30)).toBeGreaterThan(Math.sqrt(9.81 * 30)); // surface tension speeds the short ripples
    expect(omega(6)).toBeCloseTo(Math.sqrt(9.81 * 6), 1);
  });

  it('K4 only by clear day, only in shallow and near water', () => {
    expect(sunK(0.8, 1, 'clear')).toBe(1);
    for (const w of ['rain', 'storm', 'fog']) expect(sunK(0.8, 1, w)).toBe(0);
    expect(sunK(-0.2, 1, 'clear')).toBe(0);
    expect(sunK(0.8, 0, 'clear')).toBe(0);
    expect(sunK(0.15, 1, 'clear')).toBeLessThan(sunK(0.4, 1, 'clear'));
    expect(depthK(0.02)).toBe(0);
    expect(depthK(1)).toBe(1);
    expect(depthK(4)).toBe(0);
    expect(farK(10)).toBe(1);
    expect(farK(60)).toBe(0);
    expect(causticsOff('?caustics=0')).toBe(true);
    expect(causticsOff('?caustics=1')).toBe(false);
  });

  it('K5 wired: 3 marked lines after GFX-RIVERMIRROR, a lake-overlay layer (no mesh), the river overlay too; GLSL twin safe', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-CAUSTICS/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('caustics.update(')).toBeGreaterThan(main.indexOf('riverMirror.update('));
    const src = read('render/caustics.ts');
    expect(src).toMatch(/register\(\{\s*key: 'caust'/);
    expect(src).not.toMatch(/new THREE\.Mesh\(/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/bed - uCaO/); // float precision round a snapped origin
    const rm = read('render/rivermirror.ts');
    expect(rm).toContain('${CAUSTICS_GLSL}');
    expect(rm).toMatch(/causticsOff\(location\.search\)/);
    expect(rm).not.toMatch(/dFdx/); // a per-pixel direction jitters the far phases into noise
    for (const f of ['render/terrain.ts', 'render/world2/rivers-mesh.ts']) expect(read(f)).not.toMatch(/caustics/i);
    expect(CAUSTICS_GLSL).not.toMatch(/`|NaN|Infinity|undefined/);
    for (const k of CA.k) expect(CAUSTICS_GLSL).toContain(`*${k.toFixed(1).replace(/\.0$/, '.0')}`);
    const l0 = src.indexOf('`', src.indexOf('const LAYER')) + 1;
    expect(src.slice(l0, src.indexOf('}`;', l0)).replace(/\$\{[^}]*\}/g, '')).not.toMatch(/`/);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample|patch)\b\s*=/);
  });
});
