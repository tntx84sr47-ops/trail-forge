import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { RR, burstPeriod, dripLineK, dropletAt, hazeK, hash1, isRoof, roofGrid, roofrainOff } from '../client/src/render/roofrain-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-ROOFRAIN', () => {
  it('O1 no bursts when dry; harder rain bursts more often; the haze only in hard rain', () => {
    expect(burstPeriod(0)).toBe(Infinity);
    expect(burstPeriod(1)).toBeCloseTo(RR.periodFast, 9);
    expect(burstPeriod(0.3)).toBeGreaterThan(burstPeriod(0.8));
    expect(burstPeriod(0.06)).toBeLessThanOrEqual(RR.periodSlow);
    expect(hazeK(0.3)).toBe(0);
    expect(hazeK(1)).toBe(1);
    expect(roofrainOff('?roofrain=0')).toBe(true);
    expect(roofrainOff('?roofrain=1')).toBe(false);
  });

  it('O2 a burst is a short crown: droplets rise and fall back, spread round the impact, then nothing till the next', () => {
    const P = 0.5;
    const d = [0, 1, 2, 3].map((i) => dropletAt(0.06, P, 0, i));
    for (const q of d) {
      expect(q.alive).toBe(true);
      expect(q.dy).toBeGreaterThan(0);
      expect(Math.abs(q.jx)).toBeLessThanOrEqual(RR.jitter / 2);
    }
    const angles = d.map((q) => Math.atan2(q.dz, q.dx));
    expect(new Set(angles.map((a) => a.toFixed(2))).size).toBe(4); // spread round, not one way
    expect(dropletAt(RR.life + 0.05, P, 0, 0).alive).toBe(false);
    expect(dropletAt(0.06, Infinity, 0, 0).alive).toBe(false);
    // the impact point moves from one burst to the next: no fixed sparkle spots
    const a = dropletAt(0.06, P, 0.2, 0), b = dropletAt(0.06 + P, P, 0.2, 0);
    expect(a.jx === b.jx && a.jz === b.jz).toBe(false);
  });

  it('O3 the drip line comes with the rain and outlasts the ground soak', () => {
    expect(dripLineK(0, 0)).toBe(0);
    expect(dripLineK(1, 0)).toBe(1);
    expect(dripLineK(0, 1)).toBe(1); // after rain, ground still soaked
    expect(dripLineK(0, 0.5)).toBeGreaterThan(0);
    expect(dripLineK(0, 0.2)).toBe(0);
  });

  it('O4 roof cells: a grid over the footprint, centred; only roof-high hits count', () => {
    const g = roofGrid(0, 6, 0, 4);
    expect(g.length).toBe(Math.floor(6 / RR.grid) * Math.floor(4 / RR.grid));
    const xs = g.map((p) => p[0]), zs = g.map((p) => p[1]);
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(6, 6);
    expect(Math.min(...zs) + Math.max(...zs)).toBeCloseTo(4, 6);
    expect(roofGrid(0, 0.2, 0, 4)).toEqual([]);
    expect(isRoof(2.4)).toBe(true);
    expect(isRoof(0.9)).toBe(false);
    for (const n of [0, 1.5, 99, -3]) { expect(hash1(n)).toBeGreaterThanOrEqual(0); expect(hash1(n)).toBeLessThan(1); }
  });

  it('O5 wired: 3 marked lines after GFX-EAVEDRIPS; 2 instanced draws; shared scan; off on Low / battery saver; GLSL safe', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-ROOFRAIN/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('roofRain.update(')).toBeGreaterThan(main.indexOf('eaveDrips.update('));
    const src = read('render/roofrain.ts');
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(2);
    expect(src.match(/InstancedBufferGeometry\(\)/g)).toHaveLength(2);
    expect(src).toMatch(/forNearBuildings/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/fx\.wet\.value/);
    expect(src).not.toMatch(/from '\.\/builds|village-meshes/);
    // a flat ground patch must not be back-face culled; smoothstep edges must rise (edge0 < edge1)
    expect(src).toMatch(/DoubleSide/);
    for (const f of [src, read('render/eavedrips.ts')]) {
      expect(f).not.toMatch(/smoothstep\(1\., \./);
      expect(f).not.toMatch(/\bdFdx\b|\bhalf\s*=|\binput\b|\boutput\b/);
    }
  });
});
