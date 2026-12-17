import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GL, type V3, fanHalf, fanSheets, glintAt, glitterOff, roadColor, slopeVar, sourceK, windMs } from '../client/src/render/glitter-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const n = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

describe('LIVEOPS GFX-GLITTER', () => {
  const eye: V3 = [0, 2, 0];
  const lowSun = n([1, 0.08, 0]); // low in +x
  const s2 = slopeVar(windMs(0.3));

  it('G1 a low sun makes a long narrow road toward it; brightest on the line to the sun', () => {
    const on = glintAt([40, 0, 0], eye, lowSun, s2);
    const side = glintAt([40, 0, 8], eye, lowSun, s2);
    const behind = glintAt([-40, 0, 0], eye, lowSun, s2);
    expect(on).toBeGreaterThan(0.3);
    expect(side).toBeLessThan(on * 0.2);
    expect(behind).toBeLessThan(0.01);
    // long: still bright far out on the line
    expect(glintAt([150, 0, 0], eye, lowSun, s2)).toBeGreaterThan(0.3);
  });

  it('G1 a high sun makes a broad pool, not a road; the fan widens with it', () => {
    const high = n([1, 2, 0]);
    // the bright spot is where the facets look straight up between eye and sun: near, not far
    expect(glintAt([1, 0, 0], eye, high, s2)).toBeGreaterThan(glintAt([60, 0, 0], eye, high, s2));
    expect(fanHalf(0.9)).toBeGreaterThan(fanHalf(0.05) * 3);
    expect(fanHalf(-0.2)).toBe(fanHalf(0));
  });

  it('G3 wind spreads the facet slopes (Cox–Munk): a wider road; calm water a narrow one', () => {
    expect(slopeVar(0)).toBeCloseTo(0.003);
    expect(slopeVar(10)).toBeCloseTo(0.0542);
    expect(windMs(0)).toBe(GL.windMin);
    expect(windMs(1)).toBe(GL.windMax);
    const calm = slopeVar(windMs(0)), windy = slopeVar(windMs(1));
    const off: V3 = [40, 0, 4];
    expect(glintAt(off, eye, lowSun, windy)).toBeGreaterThan(glintAt(off, eye, lowSun, calm));
  });

  it('G2 the moon road by its phase; none in rain or storm; golden low sun, silver moon', () => {
    expect(sourceK(0.3, 0, 'clear')).toEqual({ k: 1, moon: false });
    expect(sourceK(0.3, 1, 'rain').k).toBe(0);
    expect(sourceK(0.3, 1, 'storm').k).toBe(0);
    expect(sourceK(0.3, 1, 'fog').k).toBeLessThan(0.5);
    const full = sourceK(-0.5, 1, 'clear'), newMoon = sourceK(-0.5, 0, 'clear');
    expect(full.moon).toBe(true);
    expect(full.k).toBeGreaterThan(0.5);
    expect(newMoon.k).toBe(0);
    expect(sourceK(-0.03, 1, 'clear').k).toBeLessThan(full.k); // twilight: neither
    const gold = roadColor(0.05, false), silver = roadColor(0.3, true);
    expect(gold[0]).toBeGreaterThan(gold[2]);
    expect(silver[2]).toBeGreaterThan(silver[0]);
  });

  it('only the water sheets near the fan are fed to the shader, nearest first', () => {
    const sheets = [
      { x: 30, z: 0, y: 1, r: 4 }, // ahead
      { x: 10, z: 1, y: 1, r: 4 }, // ahead, nearer
      { x: -30, z: 0, y: 1, r: 4 }, // behind
      { x: 2, z: 2, y: 1, r: 4 }, // round the camera: always
      { x: 900, z: 0, y: 1, r: 4 }, // too far
    ];
    const got = fanSheets(sheets, 0, 0, 0, 0.3);
    expect(got.map((s) => s.x)).toEqual([2, 10, 30]);
  });

  it('?glitter=0, budget and wiring: 1 draw, 0 lights, none on Low, the lake outline mask, 3 marked hooks', () => {
    expect(glitterOff('?glitter=0')).toBe(true);
    expect(glitterOff('?a=1&glitter=0')).toBe(true);
    expect(glitterOff('?glitter=1')).toBe(false);
    const src = read('render/glitter.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(1);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    expect(src).toContain("st.quality === 'low'");
    expect(src).toContain('inLake');
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-GLITTER/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-GLITTER/);
  });
});
