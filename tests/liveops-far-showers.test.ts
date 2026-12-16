import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  SHOWER,
  SHOWER_LANES,
  farShowersOff,
  flashLight,
  nightK,
  showerChance,
  showerDrift,
  showerFade,
  showerPlan,
  showerSky,
} from '../client/src/render/far-showers-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-FAR-SHOWERS', () => {
  it('wet season only, and only while it is not raining here', () => {
    expect(showerChance('wet', 'clear')).toBeGreaterThan(0.5);
    expect(showerChance('dry', 'clear')).toBe(0);
    for (const w of ['rain', 'storm', 'fog'] as const) expect(showerChance('wet', w)).toBe(0);
    expect(showerSky('clear')).toBe(1);
    expect(showerSky('rain')).toBe(0); // the rain has arrived: the far curtains go
  });

  it('plans are deterministic, bounded, low on the horizon, and start inside their slot', () => {
    let n = 0;
    for (let s = 0; s < 200; s++) {
      for (let l = 0; l < SHOWER.lanes; l++) {
        const p = showerPlan(s, l, 'wet', 'clear');
        expect(showerPlan(s, l, 'wet', 'clear')).toEqual(p);
        if (!p) continue;
        n++;
        expect(p.width).toBeGreaterThanOrEqual(SHOWER.widthMin);
        expect(p.width).toBeLessThanOrEqual(SHOWER.widthMax);
        expect(p.base).toBeGreaterThanOrEqual(SHOWER.baseMin);
        expect(p.base + SHOWER.topExtra).toBeLessThan(0.35); // never more than ~20° up: they are far away
        expect(p.delay).toBeLessThanOrEqual(SHOWER.slotS); // a long shower may outlive its slot: the lane skips slots while busy
      }
    }
    expect(n).toBeGreaterThan(300);
    expect(showerPlan(1, 0, 'dry', 'clear')).toBeNull();
  });

  it('fade grows and dies; drift follows the cross wind and is slow', () => {
    expect(showerFade(0, 200)).toBe(0);
    expect(showerFade(100, 200)).toBe(1);
    expect(showerFade(200, 200)).toBe(0);
    expect(showerFade(10, 200)).toBeLessThan(showerFade(30, 200));
    // a shower due east (az 0); wind blowing north (+z) moves it toward +az; wind blowing east (toward it) does not move it
    expect(showerDrift(0, 0, 1, 10)).toBeGreaterThan(0);
    expect(showerDrift(0, 1, 0, 10)).toBeCloseTo(0);
    expect(Math.abs(showerDrift(1, 0.6, 0.8, 14))).toBeLessThan(0.0015); // < ~5°/min
  });

  it('a silent flash: a double pulse, gone fast; night only', () => {
    expect(flashLight(-0.1)).toBe(0);
    expect(flashLight(0.04)).toBeGreaterThan(0.9);
    expect(flashLight(0.1)).toBeLessThan(flashLight(0.17));
    expect(flashLight(SHOWER.flashS + 0.01)).toBe(0);
    expect(nightK(0.5)).toBe(0);
    expect(nightK(0)).toBe(1);
  });

  it('?farshowers=0, budget and wiring: 1 draw, 0 lights, 3 marked hooks', () => {
    expect(farShowersOff('?farshowers=0')).toBe(true);
    expect(farShowersOff('?a=1&farshowers=0')).toBe(true);
    expect(farShowersOff('?farshowers=1')).toBe(false);
    expect(SHOWER_LANES.low).toBeLessThanOrEqual(1);
    expect(SHOWER_LANES.ultra).toBeLessThanOrEqual(SHOWER.lanes);
    const src = read('render/far-showers.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(1);
    expect(src).not.toMatch(/\bhalf\b\s*=/); // GLSL reserved word
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-FAR-SHOWERS/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-FAR-SHOWERS/);
  });
});
