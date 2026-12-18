import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { WB, highWater, lapUp, waterline, wetbanksOff } from '../client/src/render/wetbanks-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-WETBANKS', () => {
  it('B1 finds the real waterline: where the carved ground rises out of the water, between samples', () => {
    // a channel 3 m deep at the centre, banks at 1:2 from x = ±2.5, water surface at 0
    const ground = (x: number) => (Math.abs(x) < 2.5 ? -1 : -1 + (Math.abs(x) - 2.5) * 0.5);
    const h = (x: number) => ground(x);
    const d = waterline((x) => h(x), 0, 0, 1, 0, 0, 3)!;
    expect(d).toBeCloseTo(4.5, 1); // −1 + (d − 2.5)·0.5 = 0
    expect(waterline((x) => h(x), 0, 0, -1, 0, 0, 3)).toBeCloseTo(4.5, 1);
    expect(waterline(() => 0.5, 0, 0, 1, 0, 0, 3)).toBeCloseTo(3 * WB.fromK, 9); // a narrow brook: dry right away
    expect(waterline(() => -2, 0, 0, 1, 0, 0, 3)).toBeNull(); // a flooded flat: no bank in reach
  });

  it('B2 the bank stays damp to its recent high water, then dry', () => {
    expect(highWater(0)).toBe(1);
    expect(highWater(0.05)).toBeCloseTo(WB.highK, 9);
    expect(highWater(0.25)).toBeLessThan(WB.highK);
    expect(highWater(0.5)).toBe(0);
  });

  it('B3 the lap: small, more in wind; off by query', () => {
    expect(lapUp(0)).toBeCloseTo(WB.lapLo, 9);
    expect(lapUp(1)).toBeGreaterThan(lapUp(0.3));
    expect(lapUp(1)).toBeLessThan(0.06);
    expect(wetbanksOff('?wetbanks=0')).toBe(true);
    expect(wetbanksOff('?wetbanks=1')).toBe(false);
  });

  it('B4 wired: 3 marked lines after GFX-WETSHORE; one strip mesh before the rivers; the wetness law shared', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-WETBANKS/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('wetBanks.update(')).toBeGreaterThan(main.indexOf('wetShore.update('));
    const src = read('render/wetbanks.ts');
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).toContain('${WETSHORE_GLSL}');
    expect(src).toMatch(/renderOrder = 2\.5/); // the rivers (renderOrder 3) lie over its wet edge
    expect(src).toMatch(/polygonOffset = true/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    for (const f of ['render/world2/rivers-mesh.ts', 'render/terrain.ts']) expect(read(f)).not.toMatch(/wetbanks/i);
  });

  it('B5 GLSL safe', () => {
    const src = read('render/wetbanks.ts');
    const f0 = src.indexOf('`', src.indexOf('const FRAG')) + 1;
    expect(src.slice(f0, src.indexOf('}`;', f0)).replace(/\$\{[^}]*\}/g, '')).not.toMatch(/`/);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample|patch)\b\s*=/);
    expect(src).not.toMatch(/NaN|Infinity/);
  });
});
