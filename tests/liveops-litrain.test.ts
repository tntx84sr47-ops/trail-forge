import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LR, catchLight, dropFall, dropSlot, hr, litRainK, litrainOff } from '../client/src/render/litrain-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-LITRAIN', () => {
  it('L1 only at night (windows lit) and only in rain', () => {
    expect(litRainK(1, 1)).toBe(1);
    expect(litRainK(0, 1)).toBe(0);
    expect(litRainK(1, 0)).toBe(0);
    expect(litRainK(0.5, 1)).toBeCloseTo(0.5, 9);
    expect(litrainOff('?litrain=0')).toBe(true);
    expect(litrainOff('?litrain=1')).toBe(false);
  });

  it('L2 drops fill a volume in front of the glass, denser near it, stable per pane', () => {
    const s = Array.from({ length: 200 }, (_, i) => dropSlot(i, 0.37));
    for (const d of s) {
      expect(Math.abs(d.across)).toBeLessThanOrEqual(1);
      expect(d.out).toBeGreaterThanOrEqual(LR.depth0);
      expect(d.out).toBeLessThanOrEqual(LR.depth1);
    }
    const mid = (LR.depth0 + LR.depth1) / 2;
    expect(s.filter((d) => d.out < mid).length).toBeGreaterThan(s.filter((d) => d.out >= mid).length);
    expect(dropSlot(5, 0.37)).toEqual(dropSlot(5, 0.37));
    for (const n of [0, 1.5, -4]) expect(hr(n)).toBeLessThan(1);
  });

  it('L3 drops fall at rain speed through the volume and start again from the top', () => {
    const H = 3;
    expect(dropFall(0, H, 0)).toBe(0);
    expect(dropFall(0.2, H, 0)).toBeCloseTo(0.2 * LR.speed, 9);
    expect(dropFall(H / LR.speed + 0.01, H, 0)).toBeLessThan(0.2); // wrapped round to the top
    expect(dropFall(1, 0, 0)).toBe(0);
  });

  it('L4 a drop catches light only near the pane and on its lit side', () => {
    expect(catchLight(0, 0.5)).toBe(1);
    expect(catchLight(LR.reach * 2, 0.5)).toBeLessThan(0.02);
    expect(catchLight(0.5, 0.5)).toBeGreaterThan(catchLight(1.2, 0.5));
    expect(catchLight(0.2, -0.1)).toBe(0);
  });

  it('L5 wired: 3 marked lines after GFX-WETGLINT; reads the GFX-WINDOWSPILL panes; 1 additive draw; Low off; GLSL safe', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-LITRAIN\b/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('litRain.update(')).toBeGreaterThan(main.indexOf('wetGlint.update('));
    const src = read('render/litrain.ts');
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).toMatch(/AdditiveBlending/);
    expect(src).toMatch(/spill\.panes\(\)/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/fx\.rain\.value/);
    expect(src).not.toMatch(/smoothstep\(1\., \.|\bdFdx\b|\bhalf\s*=|\binput\b|\boutput\b/);
  });
});
