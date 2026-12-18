import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHOREMIRROR_GLSL, SM, bakeUV, depthToHeight, footTilt, fresnel, lightScale, marchDist, shoremirrorOff, tilt, trace, wantBake } from '../client/src/render/shoremirror-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-SHOREMIRROR', () => {
  it('S1 the bake maps the land: march steps dense near the water, the image orientation, depth back to height', () => {
    expect(marchDist(1)).toBeLessThan(4);
    expect(marchDist(SM.steps)).toBeCloseTo(SM.maxS, 9);
    for (let i = 2; i <= SM.steps; i++) expect(marchDist(i)).toBeGreaterThan(marchDist(i - 1));
    expect(SM.maxS).toBeGreaterThan(SM.half); // from one shore across the lake to the hills behind the other
    expect(bakeUV(-300, -300, -300, -300, 600)).toEqual([0, 1]); // +x right, −z up the image (camera up = −z)
    expect(bakeUV(300, 300, -300, -300, 600)).toEqual([1, 0]);
    const camY = 5 + SM.camAbove, near = 1, far = SM.camAbove + SM.below;
    for (const h of [-20, 0, 12.5, 80]) {
      const d = (camY - (h + 5) - near) / (far - near);
      expect(depthToHeight(d, camY, near, far, 5)).toBeCloseTo(h, 9);
    }
  });

  it('S2 the reflected ray finds the bank: a wall 10 m high 50 m off is seen below its skyline, not above; soft at the edge', () => {
    const wall = (x: number) => (x >= 50 ? 10 : -2);
    const hit = trace((x) => wall(x), 0, 0, 1, 0, 0.1)!;
    expect(hit.s).toBeGreaterThan(40);
    expect(hit.s).toBeLessThanOrEqual(50 + (marchDist(8) - marchDist(7))); // within one march step of the wall
    expect(hit.cover).toBe(1);
    expect(trace((x) => wall(x), 0, 0, 1, 0, 0.3)).toBeNull(); // over the skyline: only sky
    // the edge is soft round the skyline as the march samples it
    let sky = -1;
    for (let i = 1; i <= SM.steps; i++) sky = Math.max(sky, wall(marchDist(i)) / marchDist(i));
    expect(trace((x) => wall(x), 0, 0, 1, 0, sky)!.cover).toBeCloseTo(0.5, 6);
    const nearMiss = trace((x) => wall(x), 0, 0, 1, 0, sky + SM.edge * 0.5)!;
    expect(nearMiss.cover).toBeGreaterThan(0);
    expect(nearMiss.cover).toBeLessThan(0.5);
    expect(trace((x) => wall(x), 0, 0, 1, 0, sky + SM.edge * 1.01)).toBeNull();
    expect(trace(() => Number.NaN, 0, 0, 1, 0, 0.01)).toBeNull(); // past the bake: nothing invented
    expect(trace(() => -3, 0, 0, 1, 0, 0.001)).toBeNull(); // open water to the bake's edge
  });

  it('S3 Fresnel: a mirror across the lake, faint looking down; the bake re-lit to the hour; ripples blur it, the distance averages them', () => {
    expect(fresnel(1)).toBeCloseTo(0.02, 9);
    expect(fresnel(0)).toBeCloseTo(1, 9);
    expect(fresnel(0.1)).toBeGreaterThan(0.5);
    expect(lightScale(0.9, 0.9)).toBeCloseTo(1, 9);
    expect(lightScale(0, 1)).toBeLessThan(0.15);
    expect(tilt(0.8, 0)).toBeGreaterThan(tilt(0.1, 0));
    expect(tilt(0.1, 1)).toBeGreaterThan(tilt(0.1, 0));
    expect(footTilt(0.03, 0)).toBeCloseTo(0.03, 9);
    expect(footTilt(0.03, 200)).toBeLessThan(0.006);
  });

  it('S4 it bakes only near the lake in clear daylight, once and then at most every rebakeS', () => {
    const o = { distToLake: 100, day: 1, weather: 'clear', sinceBake: 0, baked: false };
    expect(wantBake(o)).toBe(true);
    expect(wantBake({ ...o, baked: true, sinceBake: 10 })).toBe(false);
    expect(wantBake({ ...o, baked: true, sinceBake: SM.rebakeS })).toBe(true);
    expect(wantBake({ ...o, distToLake: SM.nearM + 1 })).toBe(false);
    expect(wantBake({ ...o, day: 0.2 })).toBe(false);
    expect(wantBake({ ...o, weather: 'rain' })).toBe(false);
  });

  it('S5 one overlay + a bake: 3 marked lines after GFX-CATSPAWS, ?shoremirror=0, none on Low; no second compile of the scene; GLSL safe', () => {
    expect(shoremirrorOff('?shoremirror=0')).toBe(true);
    expect(shoremirrorOff('?a=1&shoremirror=0')).toBe(true);
    expect(shoremirrorOff('?shoremirror=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-SHOREMIRROR/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('shoreMirror.update(')).toBeGreaterThan(main.indexOf('catspaws.update('));
    expect(read('render/terrain.ts')).not.toMatch(/shoremirror/i);
    const src = read('render/shoremirror.ts');
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/createBakeTarget\(SM\.res, SM\.half, SM\.camAbove, SM\.below\)/); // the shared bake (GFX-LAKECOMP)
    const bt = read('render/bake-target.ts');
    expect(bt).toMatch(/isXRRenderTarget = true/); // the scene's programs keyed as for the screen
    expect(bt).toMatch(/compileAsync/); // the first bake's new materials compile in parallel first
    for (const n of ["'sky'", "'lake'", "'grass'", "'reeds'", "'lake-overlay'"]) expect(bt).toContain(n);
    expect(src).not.toMatch(/#include <tonemapping_fragment>/); // the bake is already tone-mapped
    expect(SHOREMIRROR_GLSL).not.toMatch(/`|NaN|Infinity|undefined/);
    for (const g of [SHOREMIRROR_GLSL, src]) expect(g).not.toMatch(/\b(half|input|output|filter|sample|patch)\b\s*=/);
    // GFX-LAKECOMP: a layer of the one lake overlay (its mesh, blend and colour-space output live there)
    expect(src).toMatch(/lakeOverlay\(\)/);
    expect(src).toMatch(/register\(\{\s*key: 'shore'/);
    expect(src).toMatch(/linearToOutputTexel/);
    expect(src).not.toMatch(/new THREE\.Mesh\(/);
    const l0 = src.indexOf('`', src.indexOf('const LAYER')) + 1;
    expect(src.slice(l0, src.indexOf('}`;', l0))).not.toMatch(/`/);
  });
});
