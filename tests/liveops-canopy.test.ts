import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  LEAF_AHEAD,
  LEAF_COUNT,
  LEAF_R,
  LEAF_TOP,
  SHAFT_MAX,
  SHAFT_MAX_LEN,
  canopyOff,
  leafAt,
  leafRate,
  pickGaps,
  shaftFor,
  shaftK,
  woodsFactor,
} from '../client/src/render/canopy-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-CANOPY', () => {
  it('shafts only at low sun in clear or misty air', () => {
    expect(shaftK(0.25, 1.4, 'clear')).toBeGreaterThan(0.8); // morning / evening
    expect(shaftK(0.9, 2, 'clear')).toBe(0); // noon: no beams
    expect(shaftK(0.02, 1.4, 'clear')).toBe(0); // sun on the horizon / night
    expect(shaftK(0.25, 0.2, 'clear')).toBe(0); // moon light
    expect(shaftK(0.25, 1.4, 'fog')).toBeGreaterThan(shaftK(0.25, 1.4, 'clear'));
    expect(shaftK(0.25, 1.4, 'rain')).toBeLessThan(0.15);
    expect(shaftK(0.25, 1.4, 'storm')).toBe(0);
  });

  it('woods factor: open meadow 0, forest 1', () => {
    expect(woodsFactor(0)).toBe(0);
    expect(woodsFactor(2)).toBe(0);
    expect(woodsFactor(9)).toBe(1);
    expect(woodsFactor(5)).toBeGreaterThan(0.2);
  });

  it('gaps are between neighbouring trees, in range, spaced, nearest first, capped', () => {
    const trees = [] as { x: number; z: number }[];
    for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) trees.push({ x: i * 6, z: j * 6 });
    const g = pickGaps(trees, 0, 0, 7);
    expect(g.length).toBe(7);
    for (const p of g) {
      const d = Math.hypot(p.x, p.z);
      expect(d).toBeGreaterThanOrEqual(5);
      expect(d).toBeLessThanOrEqual(32);
    }
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) expect(Math.hypot(g[i]!.x - g[j]!.x, g[i]!.z - g[j]!.z)).toBeGreaterThanOrEqual(5);
    expect(pickGaps([{ x: 10, z: 0 }], 0, 0, 7)).toEqual([]); // a lone tree on a meadow gives no beam
    expect(pickGaps(trees, 0, 0, 0)).toEqual([]);
  });

  it('a shaft lands exactly in its gap along the sun ray, length capped', () => {
    const s = { x: 0.6, y: 0.3, z: 0.742 };
    const sh = shaftFor({ x: 4, z: 5 }, 10, s)!;
    expect(sh.len).toBeLessThanOrEqual(SHAFT_MAX_LEN);
    // walking down the ray (−sun) by len from the top reaches the gap on the ground
    expect(sh.top[0] - s.x * sh.len).toBeCloseTo(4);
    expect(sh.top[1] - s.y * sh.len).toBeCloseTo(10);
    expect(sh.top[2] - s.z * sh.len).toBeCloseTo(5);
    expect(shaftFor({ x: 0, z: 0 }, 0, { x: 1, y: 0.01, z: 0 })).toBeNull();
  });

  it('leaves fall from the crowns to the ground, fade in and out, more in wind and storms', () => {
    const seeds = new Float32Array([0.1, 0.2, 0.5, 0.3]);
    for (let t = 0; t < 30; t += 0.37) {
      const l = leafAt(seeds, 0, t);
      expect(l.y).toBeLessThanOrEqual(LEAF_TOP);
      expect(l.y).toBeGreaterThanOrEqual(-0.1);
      expect(l.alpha).toBeGreaterThanOrEqual(0);
      expect(l.alpha).toBeLessThanOrEqual(1);
    }
    expect(leafRate(1, 'clear')).toBeGreaterThan(leafRate(0, 'clear'));
    expect(leafRate(0.5, 'storm')).toBeGreaterThan(leafRate(0.5, 'clear'));
    expect(leafRate(Number.NaN, 'clear')).toBeCloseTo(0.35);
    expect(leafRate(9, 'storm')).toBe(1);
  });

  it('budget: phone tiers, nothing on low, ?canopy=0 off', () => {
    expect(SHAFT_MAX.low).toBe(0);
    expect(LEAF_COUNT.low).toBe(0);
    expect(SHAFT_MAX.ultra).toBeLessThanOrEqual(9);
    expect(LEAF_COUNT.ultra).toBeLessThanOrEqual(160);
    expect(LEAF_R).toBeGreaterThan(LEAF_AHEAD - 1);
    expect(canopyOff('?canopy=0')).toBe(true);
    expect(canopyOff('?a=1&canopy=0&b=2')).toBe(true);
    expect(canopyOff('?canopy=1')).toBe(false);
    expect(canopyOff('?canopy=00')).toBe(false);
  });

  it('wiring: 2 draws, 0 lights, no shadows, 3 marked hooks in main.ts', () => {
    const src = read('render/canopy.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(2);
    expect(src).toMatch(/castShadow = false/);
    expect(src).toMatch(/tree-colliders/);
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-CANOPY(?!DRIP)/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-CANOPY/);
  });
});
