import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CD, canopyPeriod, canopyRate, canopydripOff, crownBottomK, crownDrips, h1, isCrown } from '../client/src/render/canopydrip-model';
import { dripRate } from '../client/src/render/eavedrips-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-CANOPYDRIP', () => {
  it('C1 dry trees do not drip; rain throughfall drips; leaves drain longer than roofs', () => {
    expect(canopyPeriod(canopyRate(0, 0))).toBe(Infinity);
    expect(canopyPeriod(canopyRate(1, 1))).toBeLessThan(1);
    // after rain, at a soak where the eaves have already stopped, the trees still drip
    expect(dripRate(0, 0.5)).toBe(0);
    expect(canopyRate(0, 0.5)).toBeGreaterThan(0.02);
    expect(Number.isFinite(canopyPeriod(canopyRate(0, 0.5)))).toBe(true);
    expect(canopyPeriod(canopyRate(0, 0.2))).toBe(Infinity);
    expect(canopydripOff('?canopydrip=0')).toBe(true);
    expect(canopydripOff('?canopydrip=1')).toBe(false);
  });

  it('C2 only crowns drip: wide and tall parts, not trunks, ferns or grass', () => {
    expect(isCrown(4, 3.2)).toBe(true);
    expect(isCrown(0.4, 3.6)).toBe(false); // trunk
    expect(isCrown(2, 0.8)).toBe(false); // fern / bush
  });

  it('C3 drip points lie inside the crown spread, at its underside, the same each time for a tree', () => {
    const a = crownDrips(10, 14, 3, 7, -2, 2, 42.5), b = crownDrips(10, 14, 3, 7, -2, 2, 42.5);
    expect(a).toEqual(b);
    expect(a).toHaveLength(CD.perTree);
    for (const p of a) {
      expect(((p.x - 12) / (2 * CD.spreadK)) ** 2 + (p.z / (2 * CD.spreadK)) ** 2).toBeLessThanOrEqual(1 + 1e-9);
      expect(p.y).toBeCloseTo(3 + 4 * CD.fromK, 9);
      expect(p.seed).toBeGreaterThanOrEqual(0);
      expect(p.seed).toBeLessThan(1);
    }
    expect(crownDrips(10, 14, 3, 7, -2, 2, 7.1)).not.toEqual(a);
    for (const n of [0, 2.5, -7]) expect(h1(n)).toBeLessThan(1);
  });

  it('C4 the crown underside of a whole-tree model is found from its vertices (trunk near the axis, leaves out)', () => {
    const xs: number[] = [], ys: number[] = [], zs: number[] = [];
    for (let y = 0; y <= 6; y += 0.25) for (const [x, z] of [[0.15, 0], [-0.15, 0], [0, 0.15]]) { xs.push(x!); ys.push(y); zs.push(z!); } // trunk 0..6 m
    for (let i = 0; i < 200; i++) { const a = i * 2.4, r = 1 + (i % 5) * 0.2, y = 4 + (i % 9) * 0.45; xs.push(Math.cos(a) * r); ys.push(y); zs.push(Math.sin(a) * r); } // crown 4..7.6 m
    const k = crownBottomK(xs, ys, zs);
    expect(k * 7.6).toBeGreaterThan(3.7);
    expect(k * 7.6).toBeLessThan(4.6);
    // a crown-only part starts at its bottom
    expect(crownBottomK([1, -1, 0, 0], [0, 0, 1, 1], [0, 0, 1, -1])).toBeCloseTo(0, 6);
  });

  it('C5 wired: 3 marked lines after GFX-ROOFRAIN; reuses the eave drip mesh (no new shader); forest files untouched', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-CANOPYDRIP/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('canopyDrip.update(')).toBeGreaterThan(main.indexOf('roofRain.update('));
    const src = read('render/canopydrip.ts');
    expect(src).toMatch(/makeDripMesh\('canopydrip'/);
    expect(src).not.toMatch(/new THREE\.Mesh\(|ShaderMaterial/);
    expect(src).not.toMatch(/from '\.\/glb-forest|from '\.\/terrain/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/fx\.wet\.value/);
    expect(read('render/eavedrips.ts')).toMatch(/uJit/);
  });
});
