import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { WS2, haloScale, isWindowMat, litK, panesOf, patchGain, patchI, windowspillOff } from '../client/src/render/windowspill-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

/** A box's vertices (24 indexed-style corners repeated, or 36 for a non-indexed box). */
function box(w: number, h: number, d: number, x: number, y: number, z: number, n: 24 | 36): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(x + (i & 1 ? w / 2 : -w / 2), y + (i & 2 ? h / 2 : -h / 2), z + (i & 4 ? d / 2 : -d / 2));
  return out;
}

describe('LIVEOPS GFX-WINDOWSPILL', () => {
  it('W1 strength follows the window material: dark by day, full at night', () => {
    expect(litK(WS2.dayE)).toBe(0);
    expect(litK(WS2.nightE)).toBe(1);
    expect(litK(0.89)).toBe(1); // the kit models' window runs a little hotter
    expect(litK(0.3)).toBeGreaterThan(0);
    expect(litK(0.3)).toBeLessThan(1);
    expect(windowspillOff('?windowspill=0')).toBe(true);
    expect(windowspillOff('?windowspill=1')).toBe(false);
  });

  it('W2 the lit-window material is dark glass with a warm emissive (both village window kinds), nothing else', () => {
    expect(isWindowMat([0.021, 0.045, 0.062], [1, 0.55, 0.16])).toBe(true); // village-meshes WIN 0x283c46 / 0xffc46f (linear)
    expect(isWindowMat([0.11, 0.1, 0.09], [1, 0.53, 0.12])).toBe(true); // kit window 0x5f5955 / 0xffc060
    expect(isWindowMat([0.8, 0.7, 0.5], [1, 0.55, 0.16])).toBe(false); // a bright lamp shade
    expect(isWindowMat([0.02, 0.04, 0.06], [0, 0, 0])).toBe(false); // unlit glass
    expect(isWindowMat([0.02, 0.04, 0.06], [0.2, 0.4, 1])).toBe(false); // a cold blue glow
  });

  it('W3 panes from merged boxes (24 or 36 vertices): centre, size, outward wall normal; thick boxes skipped', () => {
    const pos = [...box(0.5, 0.58, 0.04, -1, 1.55, 2, 24), ...box(0.04, 0.6, 0.6, 3, 1.5, 0, 24), ...box(1, 1, 1, 0, 1, 0, 24)];
    const p = panesOf(pos, 0, 0);
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({ x: -1, z: 2, nx: 0, nz: 1 });
    expect(p[0]!.w).toBeCloseTo(0.5, 6);
    expect(p[1]).toMatchObject({ x: 3, nx: 1, nz: 0 });
    expect(panesOf(box(0.5, 0.58, 0.04, 0, 1.5, -2, 36), 0, 0, 36)[0]).toMatchObject({ nz: -1 });
    expect(panesOf(box(0.5, 0.58, 0.04, 0, 1.5, -2, 36), 0, 0, 24)).toEqual([]); // wrong chunk: no false panes
  });

  it('W4 the halo widens in rain and fog; the patch fades out and to the sides and brightens when wet', () => {
    expect(haloScale(0, false)).toBe(1);
    expect(haloScale(1, false)).toBeCloseTo(1 + WS2.haloWet, 9);
    expect(haloScale(0, true)).toBeCloseTo(1 + WS2.haloWet, 9);
    expect(patchGain(1)).toBeGreaterThan(patchGain(0));
    expect(patchI(0, 0)).toBe(1);
    expect(patchI(WS2.patchLen, 0)).toBe(0);
    expect(patchI(1, 0)).toBeGreaterThan(patchI(1, 0.9));
    expect(patchI(0.5, 0)).toBeGreaterThan(patchI(1.5, 0));
  });

  it('W5 wired: 3 marked lines after GFX-RAINSTEAM; 2 additive draws, no real lights; village files untouched; Low off', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-WINDOWSPILL\b/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('windowSpill.update(')).toBeGreaterThan(main.indexOf('rainSteam.update('));
    const src = read('render/windowspill.ts');
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(2);
    expect(src).toMatch(/AdditiveBlending/);
    expect(src).not.toMatch(/PointLight|SpotLight|RectAreaLight/);
    expect(src).not.toMatch(/from '\.\.\/world\/village-meshes|from '\.\/builds/);
    expect(src).toMatch(/emissiveIntensity/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).not.toMatch(/smoothstep\(1\., \.|\bdFdx\b|\bhalf\s*=|\binput\b|\boutput\b/);
  });
});
