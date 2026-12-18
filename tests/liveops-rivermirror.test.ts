import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { RIVERMIRROR_GLSL, RM, flowTilt, insideBake, marchDistR, rivermirrorOff, traceR, wantBake } from '../client/src/render/rivermirror-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-RIVERMIRROR', () => {
  it('R1 the march starts at the river\'s own banks: the first steps are short, it reaches across the valley', () => {
    expect(marchDistR(1)).toBeLessThan(1.5);
    expect(marchDistR(RM.steps)).toBeCloseTo(RM.maxS, 9);
    for (let i = 2; i <= RM.steps; i++) expect(marchDistR(i)).toBeGreaterThan(marchDistR(i - 1));
    expect(RM.maxS).toBeGreaterThan(RM.half); // from the bake's middle, past its edge (then the edge fade takes over)
  });

  it('R2 heights are absolute: the same bank is seen from a river pixel at any level of the falling river', () => {
    // a bank 4 m above the water at 8 m off; the river surface 37 m or 2 m up the valley
    for (const y of [37, 2]) {
      const bank = (x: number) => (x >= 8 ? y + 4 : y - 1);
      const hit = traceR((x) => bank(x), 0, 0, y, 1, 0, 0.2)!;
      expect(hit.cover).toBe(1);
      expect(hit.s).toBeGreaterThan(6);
      expect(hit.s).toBeLessThan(12);
      expect(traceR((x) => bank(x), 0, 0, y, 1, 0, 0.8)).toBeNull(); // looking higher: only sky
    }
    expect(traceR(() => Number.NaN, 0, 0, 0, 1, 0, 0.01)).toBeNull();
  });

  it('R3 the current shakes the middle, the banks stay clearer; wind and rain on top', () => {
    expect(flowTilt(1, 0, 0)).toBeGreaterThan(flowTilt(0, 0, 0) * 3);
    expect(flowTilt(0.5, 0.8, 0)).toBeGreaterThan(flowTilt(0.5, 0, 0));
    expect(flowTilt(0.5, 0, 1)).toBeGreaterThan(flowTilt(0.5, 0, 0));
    expect(RM.foamEdge).toBeLessThan(1); // the foam line keeps its white
  });

  it('R4 the bake follows the player near a river, in clear daylight; nothing is drawn off its edge', () => {
    const o = { distToRiver: 20, day: 1, weather: 'clear', sinceBake: 5, baked: true, moved: 10 };
    expect(wantBake(o)).toBe(false);
    expect(wantBake({ ...o, baked: false })).toBe(true);
    expect(wantBake({ ...o, moved: RM.moveM + 1 })).toBe(true);
    expect(wantBake({ ...o, sinceBake: RM.rebakeS })).toBe(true);
    expect(wantBake({ ...o, baked: false, distToRiver: RM.nearM + 1 })).toBe(false);
    expect(wantBake({ ...o, baked: false, weather: 'storm' })).toBe(false);
    expect(wantBake({ ...o, baked: false, day: 0.3 })).toBe(false);
    expect(RM.moveM + RM.nearM).toBeLessThan(RM.half * 2); // a re-centred bake still holds the river near the player
    expect(insideBake(0, 0, -200, -200, 400)).toBe(1);
    expect(insideBake(-195, 0, -200, -200, 400)).toBe(0);
    expect(insideBake(-170, 0, -200, -200, 400)).toBeGreaterThan(0);
  });

  it('R5 one overlay on world2-rivers by reference; the shared bake target keyed like the screen; GLSL safe; ?rivermirror=0', () => {
    expect(rivermirrorOff('?rivermirror=0')).toBe(true);
    expect(rivermirrorOff('?rivermirror=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-RIVERMIRROR/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('riverMirror.update(')).toBeGreaterThan(main.indexOf('figureMirror.update('));
    expect(read('render/world2/rivers-mesh.ts')).not.toMatch(/rivermirror/i);
    const src = read('render/rivermirror.ts');
    expect(src).toMatch(/getObjectByName\('world2-rivers'\)/);
    expect(src).toMatch(/new THREE\.Mesh\(rv\.geometry/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/#include <colorspace_fragment>/);
    expect(src).not.toMatch(/#include <tonemapping_fragment>/);
    expect(src).toMatch(/gY = vW\.y/); // each pixel marches from its own water height
    const bt = read('render/bake-target.ts');
    expect(bt).toMatch(/isXRRenderTarget = true/);
    expect(bt).toMatch(/internalFormat = 'RGBA8'/);
    expect(bt).toMatch(/compileAsync/);
    expect(bt).toMatch(/m\.transparent && !m\.depthWrite/); // light effects and the water surfaces stay out of the bake
    expect(bt).toMatch(/finally/); // the scene is always restored
    expect(RIVERMIRROR_GLSL).not.toMatch(/`|NaN|Infinity|undefined/);
    for (const g of [RIVERMIRROR_GLSL, src, bt]) expect(g).not.toMatch(/\b(half|input|output|filter|sample|patch)\b\s*=[^=]/);
    const f0 = src.indexOf('`', src.indexOf('const FRAG')) + 1;
    expect(src.slice(f0, src.indexOf('}`;', f0))).not.toMatch(/`/);
  });
});
