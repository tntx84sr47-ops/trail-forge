import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CATSPAWS_GLSL, CW, capK, catspawsOff, glassK, patchShare, patchSpeed, patchThreshold, windFrame } from '../client/src/render/catspaws-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-CATSPAWS', () => {
  it('C1 gust patches: none in light air, more with a stronger wind and its gusts, capped; rain roughens the whole lake instead', () => {
    expect(patchShare(0.1, 0.5, 0)).toBe(0);
    expect(patchShare(0.4, 0, 0)).toBeGreaterThan(0);
    expect(patchShare(0.6, 0, 0)).toBeGreaterThan(patchShare(0.4, 0, 0));
    expect(patchShare(0.4, 0.8, 0)).toBeGreaterThan(patchShare(0.4, 0, 0));
    expect(patchShare(1, 1, 0)).toBeLessThanOrEqual(CW.maxShare);
    expect(patchShare(0.6, 0.3, 1)).toBe(0);
    expect(patchThreshold(0)).toBeGreaterThan(patchThreshold(CW.maxShare));
  });

  it('C2 they race downwind at gust speed (m/s), and the field moves along the wind', () => {
    expect(patchSpeed(0, 0)).toBeCloseTo(CW.speedLo, 9);
    expect(patchSpeed(1, 1)).toBeGreaterThan(6);
    expect(patchSpeed(1, 1)).toBeLessThan(10);
    // a point 5 m downwind after the field travelled 5 m has the field value the point upwind had before
    const [dx, dz] = [Math.cos(0.7), Math.sin(0.7)];
    const a = windFrame(0, 0, dx, dz, 0), b = windFrame(5 * dx, 5 * dz, dx, dz, 5);
    expect(b[0]).toBeCloseTo(a[0], 9);
    expect(b[1]).toBeCloseTo(a[1], 9);
    expect(CW.alongM).toBeGreaterThan(CW.acrossM * 2); // streaks stretched along the wind
  });

  it('C3 whitecaps only in a strong wind, more in a storm; only over deep water', () => {
    expect(capK(0.5, 'clear')).toBe(0);
    expect(capK(0.95, 'clear')).toBe(1);
    expect(capK(0.75, 'storm')).toBeGreaterThan(capK(0.75, 'rain'));
    expect(CW.capDepth).toBeGreaterThanOrEqual(1);
  });

  it('C4 the glassy calm: early morning light air, never in rain or a breeze, never at noon', () => {
    expect(glassK(0.28, 0.05, 'clear')).toBe(1);
    expect(glassK(0.28, 0.05, 'fog')).toBe(1);
    expect(glassK(0.28, 0.05, 'rain')).toBe(0);
    expect(glassK(0.28, 0.5, 'clear')).toBe(0);
    expect(glassK(0.5, 0.05, 'clear')).toBe(0);
    expect(glassK(0.1, 0.05, 'clear')).toBe(0);
  });

  it('C5 one hooked overlay: 3 marked lines after GFX-FOGWALK, ?catspaws=0, none on Low; the lake file untouched; GLSL safe', () => {
    expect(catspawsOff('?catspaws=0')).toBe(true);
    expect(catspawsOff('?a=1&catspaws=0')).toBe(true);
    expect(catspawsOff('?catspaws=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-CATSPAWS/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('catspaws.update(')).toBeGreaterThan(main.indexOf('fogWalk.update('));
    expect(read('render/terrain.ts')).not.toMatch(/catspaws/i);
    const src = read('render/catspaws.ts');
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/depthWrite: false/);
    expect(src).toMatch(/#include <colorspace_fragment>/);
    expect(src).toMatch(/getObjectByName\('water-surface'\)/);
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).toMatch(/s\.geometry/); // the lake's own geometry, by reference
    expect(CATSPAWS_GLSL).not.toMatch(/`|NaN|Infinity|undefined/);
    for (const g of [CATSPAWS_GLSL, src]) expect(g).not.toMatch(/\b(half|input|output|filter|sample|patch)\b\s*=/);
    const f0 = src.indexOf('`', src.indexOf('const FRAG')) + 1;
    expect(src.slice(f0, src.indexOf('}`;', f0))).not.toMatch(/`/);
  });
});
