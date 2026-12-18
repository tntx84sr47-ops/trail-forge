import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { RS, darkK, porosity, rainsoakOff, soaks, wetRough } from '../client/src/render/rainsoak-model';
import { rainWetTarget } from '../client/src/render/wetness-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const C = (o: Partial<Parameters<typeof soaks>[0]> = {}) => soaks({ names: ['wall', 'house-1', 'tf-homesteads', ''], figure: false, type: 'MeshStandardMaterial', transparent: false, emissive: 0, ...o });

describe('LIVEOPS GFX-RAINSOAK', () => {
  it('R1 dry stays as it was; soaked porous stuff darkens to ~0.6, metal barely', () => {
    expect(darkK(0, 1)).toBe(1);
    expect(darkK(1, porosity(0))).toBeCloseTo(1 - RS.darken, 9);
    expect(darkK(1, porosity(1))).toBeGreaterThan(0.9);
    expect(darkK(0.5, 1)).toBeGreaterThan(darkK(1, 1));
  });

  it('R2 a water film makes it glossier, never rougher, with a floor', () => {
    expect(wetRough(0.9, 0, 1)).toBe(0.9);
    expect(wetRough(0.9, 1, 1)).toBeCloseTo(0.9 * RS.roughK, 9);
    expect(wetRough(0.2, 1, 1)).toBe(RS.roughMin);
    expect(wetRough(0.1, 1, 1)).toBe(0.1); // already glossier than the floor: unchanged
    for (const w of [0, 0.3, 1]) expect(wetRough(0.7, w, 0.5)).toBeLessThanOrEqual(0.7);
  });

  it('R3 only the world\'s lit, opaque things soak; figures, the terrain, water and glows keep their own look', () => {
    expect(C()).toBe(true);
    expect(C({ type: 'MeshLambertMaterial' })).toBe(true);
    expect(C({ figure: true })).toBe(false);
    expect(C({ names: ['torso', 'char-hero', ''] })).toBe(false);
    expect(C({ names: ['terrain-near', ''] })).toBe(false);
    expect(C({ names: ['lily', 'lake', ''] })).toBe(false);
    expect(C({ transparent: true })).toBe(false);
    expect(C({ emissive: 0.5 })).toBe(false);
    expect(C({ type: 'MeshBasicMaterial' })).toBe(false);
    expect(C({ type: 'ShaderMaterial' })).toBe(false);
    expect(rainsoakOff('?rainsoak=0')).toBe(true);
    expect(rainsoakOff('?rainsoak=1')).toBe(false);
  });

  it('R4 follows the ground\'s own soak curve (fx.wet): storm soaks fully, fog only dampens', () => {
    expect(rainWetTarget('storm')).toBe(1);
    expect(darkK(rainWetTarget('fog'), 1)).toBeGreaterThan(0.9);
    const src = read('render/rainsoak.ts');
    expect(src).toMatch(/fx\.wet\.value/);
  });

  it('R5 wired: 3 marked lines after GFX-WETBANKS; material values only (no recompiles, no meshes); others\' values respected', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-RAINSOAK/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('rainSoak.update(')).toBeGreaterThan(main.indexOf('wetBanks.update('));
    const src = read('render/rainsoak.ts');
    expect(src).not.toMatch(/needsUpdate|onBeforeCompile|new THREE\.Mesh\(|customProgramCacheKey/);
    expect(src).toMatch(/!m\.color\.equals\(r\.lastC\)/); // a colour another system set becomes the new dry base
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/motionParts/); // animals are figures too
  });
});
