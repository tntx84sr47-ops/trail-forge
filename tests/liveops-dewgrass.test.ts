import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DG, dewgrassOff, knocked, meadowK, newTrail, patchOrigin, stepTrail, trailRaster } from '../client/src/render/dewgrass-model';
import type { WebGround } from '../client/src/render/dewwebs-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const flat: WebGround = { height: () => 10, ok: () => true, density: () => 0.1, keep: [] };

describe('LIVEOPS GFX-DEWGRASS', () => {
  it('G1 dew lies on the open meadow only: none off it (roads, water, villages), thinner and then none in the woods', () => {
    expect(meadowK(flat, 0, 0)).toBeGreaterThan(0.95);
    expect(meadowK({ ...flat, ok: () => false }, 0, 0)).toBe(0);
    expect(meadowK({ ...flat, density: () => DG.woodMax }, 0, 0)).toBe(0);
    expect(meadowK({ ...flat, density: () => 0.45 }, 0, 0)).toBeLessThan(meadowK(flat, 0, 0));
  });

  it('G2 the patch moves in whole snap steps round the camera (never swims) and always covers the camera with room ahead', () => {
    const a = patchOrigin(101.3, -47.9), b = patchOrigin(101.9, -47.2);
    expect(a).toEqual(b);
    for (const [cx, cz] of [[0, 0], [13.7, -8.2], [-301.9, 455.5]] as const) {
      const [x0, z0] = patchOrigin(cx, cz);
      expect((x0 + DG.half) % DG.snap).toBeCloseTo(0, 9);
      expect(cx - x0).toBeGreaterThanOrEqual(DG.half - DG.snap / 2);
      expect(x0 + DG.half * 2 - cx).toBeGreaterThanOrEqual(DG.half - DG.snap / 2);
      expect(DG.half - DG.snap / 2).toBeGreaterThanOrEqual(DG.fadeHi - 1); // the fade ends inside the patch
      expect(cz - z0).toBeGreaterThanOrEqual(DG.half - DG.snap / 2);
    }
  });

  it('G3 the trail: a point every step metres per walker, gaps filled, a jump starts a new line, the oldest drop off', () => {
    const t = newTrail();
    expect(stepTrail(t, [{ id: 'char-hero', x: 0, z: 0 }])).toBe(true);
    expect(stepTrail(t, [{ id: 'char-hero', x: 0.2, z: 0 }])).toBe(false);
    stepTrail(t, [{ id: 'char-hero', x: 2.2, z: 0 }]); // a fast stride: filled with 4 points
    expect(t.pts.length).toBe(1 + Math.floor(2.2 / DG.step));
    for (let i = 1; i < t.pts.length; i++) expect(Math.hypot(t.pts[i]![0] - t.pts[i - 1]![0], t.pts[i]![1] - t.pts[i - 1]![1])).toBeLessThanOrEqual(DG.step + 1e-9);
    const n = t.pts.length;
    stepTrail(t, [{ id: 'char-hero', x: 80, z: 0 }]); // a teleport: one new point, no line across the map
    expect(t.pts.length).toBe(n + 1);
    stepTrail(t, [{ id: 'char-adam', x: 5, z: 5 }, { id: 'char-jacqueline-ai', x: 6, z: 5 }]); // the family leaves trails too
    expect(t.pts.length).toBe(n + 3);
    for (let i = 0; i < 300; i++) stepTrail(t, [{ id: 'char-hero', x: 80 + i * 0.6, z: 0 }]);
    expect(t.pts.length).toBe(DG.len);
    expect(t.pts[t.pts.length - 1]![0]).toBeCloseTo(80 + 299 * 0.6, 9);
  });

  it('G4 the dew is knocked off on the trail and stays a step aside; the texture matches the rule', () => {
    const pts: [number, number][] = [[0, 0], [0.5, 0], [1, 0]];
    expect(knocked(0.5, 0, pts)).toBe(1);
    expect(knocked(0.5, DG.r * 0.5, pts)).toBe(1);
    expect(knocked(0.5, DG.r + 0.05, pts)).toBe(0);
    expect(knocked(5, 5, [])).toBe(0);
    const size = DG.half * 2, res = DG.res, x0 = -20, z0 = -20, tx = size / res;
    const img = trailRaster(pts, x0, z0, size);
    expect(img.length).toBe(res * res);
    for (const [x, z] of [[0.5, 0], [0.5, 0.3], [3, 3], [0.5, 0.48], [-0.3, 0]] as const) {
      const i = Math.floor((x - x0) / tx), j = Math.floor((z - z0) / tx);
      const cx = x0 + (i + 0.5) * tx, cz = z0 + (j + 0.5) * tx;
      expect(img[j * res + i]! / 255).toBeCloseTo(knocked(cx, cz, pts), 2);
    }
    expect(trailRaster([], x0, z0, size).every((v) => v === 0)).toBe(true);
    expect(trailRaster([[500, 500]], x0, z0, size).every((v) => v === 0)).toBe(true); // off the patch: nothing, no crash
  });

  it('G5 one hooked draw: 3 marked lines, ?dewgrass=0, none on Low, no depth write, shares the GFX-DEWWEBS dew clock; GLSL safe', () => {
    expect(dewgrassOff('?dewgrass=0')).toBe(true);
    expect(dewgrassOff('?x=1&dewgrass=0')).toBe(true);
    expect(dewgrassOff('?dewgrass=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-DEWGRASS/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    const src = read('render/dewgrass.ts');
    expect(src).toMatch(/dewK\(st\.timeOfDay, weather, wet\)/);
    expect(src).toMatch(/depthWrite: false/);
    expect(src).toMatch(/quality !== 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    // a GLSL template must not hold a backtick in a comment (it would end the template)
    const frag = src.slice(src.indexOf('const FRAG'), src.indexOf('}`;', src.indexOf('const FRAG')));
    expect(frag).toMatch(/gl_FragColor = vec4\(col, dark\)/);
  });
});
