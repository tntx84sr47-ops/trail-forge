import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FM, figuremirrorOff, mirrorPoint, nearWater, reflectance, rtSize } from '../client/src/render/figuremirror-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-FIGUREMIRROR', () => {
  it('F1 the mirror image: as far under the water as the figure stands above it', () => {
    const a = mirrorPoint({ x: 3, y: 5.8, z: -2 }, 4.1);
    expect([a.x, a.z]).toEqual([3, -2]);
    expect(a.y).toBeCloseTo(2.4, 12);
    const p = { x: 1, y: 7, z: 2 };
    const m = mirrorPoint(mirrorPoint(p, 4), 4);
    expect(m.y).toBeCloseTo(p.y, 12);
  });

  it('F2 a cheap target: a third of the drawing buffer, never wider than rtMax, aspect kept', () => {
    expect(rtSize(956, 440)).toEqual([319, 147]);
    const [w, h] = rtSize(2868, 1320); // iPhone 17 Pro Max landscape at dpr 3
    expect(w).toBe(FM.rtMax);
    expect(w / h).toBeCloseTo(2868 / 1320, 1);
    expect(rtSize(1, 1)).toEqual([1, 1]);
  });

  it('F3 only figures at the water: by the lake, feet not far above or below the water', () => {
    expect(nearWater(80, 5, 0, 0, 0, 108, 4)).toBe(true);
    expect(nearWater(108 + FM.marginM + 1, 5, 0, 0, 0, 108, 4)).toBe(false);
    expect(nearWater(80, 4 + FM.aboveM + 0.5, 0, 0, 0, 108, 4)).toBe(false); // up a hill by the lake
    expect(nearWater(80, 0, 0, 0, 0, 108, 4)).toBe(false); // swimming deep / under the lake
  });

  it('F4 the water gives back more at a grazing view, never a full mirror, and some even looking down', () => {
    expect(reflectance(1)).toBeCloseTo(0.02 + FM.base, 9);
    expect(reflectance(0.05)).toBe(FM.maxA);
    expect(reflectance(0.3)).toBeGreaterThan(reflectance(0.8));
    expect(FM.maxA).toBeLessThan(1);
  });

  it('F5 hooked after GFX-SHOREMIRROR; figures only by layer, lights too (no recompiles); screen-keyed target; state restored; ?figuremirror=0', () => {
    expect(figuremirrorOff('?figuremirror=0')).toBe(true);
    expect(figuremirrorOff('?figuremirror=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-FIGUREMIRROR/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('figureMirror.update(')).toBeGreaterThan(main.indexOf('shoreMirror.update('));
    expect(read('render/terrain.ts')).not.toMatch(/figuremirror/i);
    const src = read('render/figuremirror.ts');
    expect(src).toMatch(/mcam\.layers\.set\(FM\.layer\)/);
    expect(src).toMatch(/isLight\) \{ o\.layers\.enable\(FM\.layer\)/);
    expect(src).toMatch(/isXRRenderTarget = true/);
    expect(src).toMatch(/beforeRender: /); // rendered in the overlay's onBeforeRender, with the frame's own camera
    expect(read('render/lake-overlay.ts')).toMatch(/onBeforeRender/);
    expect(src).toMatch(/pm\[10\] = clip\.z/); // the oblique near plane at the water
    for (const r of ['renderer.setRenderTarget(prevRT)', 'scene.background = bg', 'renderer.setClearColor(clear, prevAlpha)', 'renderer.shadowMap.autoUpdate = prevShadow']) expect(src).toContain(r);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).not.toMatch(/#include <tonemapping_fragment>/);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample|patch)\b\s*=/);
    // GFX-LAKECOMP: a layer of the one lake overlay (its mesh, blend and colour-space output live there)
    expect(src).toMatch(/lakeOverlay\(\)/);
    expect(src).toMatch(/register\(\{\s*key: 'figure'/);
    expect(src).toMatch(/linearToOutputTexel/);
    expect(src).not.toMatch(/new THREE\.Mesh\(/);
    const l0 = src.indexOf('`', src.indexOf('const LAYER')) + 1;
    expect(src.slice(l0, src.indexOf('}`;', l0))).not.toMatch(/`/);
  });
});
