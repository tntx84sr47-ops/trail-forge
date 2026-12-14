import { describe, expect, it } from 'vitest';
import {
  coverAt, easeFrost, EDGE, fieldsOk, frostTarget, LINE_FRESH, LINE_MELT, LINE_START, LOW_REACH, MARK, snowFragGlsl, snowOn,
  snowParsGlsl, stepLine, TAU_FALL,
} from '../client/src/render/snowline-model.ts';

/** GFX-SNOWLINE: the pure rules (client/src/render/snowline-model.ts has no three import, so the root suite can load it). */
const run = (line: number, weather: string, tod: number, seconds: number, dt = 0.5): number => {
  for (let t = 0; t < seconds; t += dt) line = stepLine(line, weather, tod, dt);
  return line;
};

describe('GFX-SNOWLINE line', () => {
  it('rain brings fresh snow down the slopes within a few minutes, a storm faster', () => {
    const rain = run(LINE_START, 'rain', 0.5, TAU_FALL);
    expect(rain).toBeLessThan(LINE_START - 10);
    expect(run(LINE_START, 'storm', 0.5, TAU_FALL)).toBeLessThan(rain);
    expect(run(LINE_START, 'rain', 0.5, 600)).toBeCloseTo(LINE_FRESH, 1);
  });
  it('the sun melts it back slowly, never above LINE_MELT; night and fog hold it', () => {
    const tenMin = run(LINE_FRESH, 'clear', 0.5, 600);
    expect(tenMin).toBeGreaterThan(LINE_FRESH + 5);
    expect(tenMin).toBeLessThan(LINE_MELT - 5); // not a jump
    expect(run(LINE_FRESH, 'clear', 0.5, 4 * 3600)).toBeLessThanOrEqual(LINE_MELT);
    expect(run(LINE_FRESH, 'clear', 0.5, 4 * 3600)).toBeGreaterThan(LINE_MELT - 1);
    expect(run(150, 'clear', 0.95, 600)).toBe(150); // night
    expect(run(150, 'fog', 0.5, 600)).toBe(150);
  });
  it('a long dt (tab back from sleep) cannot jump the line', () => {
    expect(stepLine(LINE_START, 'rain', 0.5, 3600)).toBeGreaterThan(LINE_START - 3);
  });
  it('the peaks (~196–202 m) stay white even at the highest line, the camp (~8 m) never', () => {
    expect(coverAt(-725, 200, -650, 1, LINE_MELT, 0)).toBeGreaterThan(0.95);
    expect(coverAt(0, 8, 0, 1, LINE_FRESH, 1)).toBe(0);
  });
});

describe('GFX-SNOWLINE cover', () => {
  it('only on up-facing surfaces: steep cliffs and walls shed it', () => {
    expect(coverAt(-700, 195, -640, 1, 150, 0)).toBeGreaterThan(0.95);
    expect(coverAt(-700, 195, -640, 0.4, 150, 0)).toBe(0);
    expect(coverAt(-700, 195, -640, 0, 150, 0)).toBe(0);
  });
  it('the edge is ragged: along one contour the cover varies (no straight line)', () => {
    const line = 160;
    const row = Array.from({ length: 80 }, (_, i) => coverAt(-900 + i * 7, line, -600, 1, line, 0));
    expect(Math.max(...row) - Math.min(...row)).toBeGreaterThan(0.5);
  });
  it('night frost: a thin rime below the line, none by day', () => {
    const y = 150 - EDGE - 4;
    let day = 0, night = 0;
    for (let i = 0; i < 50; i++) { day += coverAt(-800 + i * 9, y, -640, 1, 150, 0); night += coverAt(-800 + i * 9, y, -640, 1, 150, 1); }
    expect(night).toBeGreaterThan(day + 2);
    for (let i = 0; i < 50; i++) expect(coverAt(-800 + i * 9, y, -640, 1, 150, 1)).toBeLessThanOrEqual(0.43 + 1e-9 + (coverAt(-800 + i * 9, y, -640, 1, 150, 0)));
  });
  it('nothing can be white below line - LOW_REACH (the shader skips the maths there)', () => {
    for (let i = 0; i < 200; i++) expect(coverAt(i * 13.7, 150 - LOW_REACH - 0.01, i * 7.3, 1, 150, 1)).toBe(0);
  });
  it('frost is full at night, gone by mid-morning, eased', () => {
    expect(frostTarget(0.95)).toBe(1);
    expect(frostTarget(0.5)).toBe(0);
    expect(easeFrost(0, 1, 1)).toBeGreaterThan(0);
    expect(easeFrost(0, 1, 1)).toBeLessThan(0.1);
  });
});

describe('GFX-SNOWLINE shader text', () => {
  it('?snow=0 switches it off', () => {
    expect(snowOn('')).toBe(true);
    expect(snowOn('?snow=0')).toBe(false);
  });
  it('the fragment skips skinned meshes (people, horses) and writes the r187 physical fields', () => {
    const frag = snowFragGlsl();
    expect(frag).toContain(MARK);
    expect(frag).toContain('#ifndef USE_SKINNING');
    expect(frag).toContain('material.diffuseContribution');
    expect(frag).toContain('material.specularColorBlended');
    expect(frag).toContain('tfSnow.w > 0.5'); // custom ShaderMaterials read the uniform as 0 = off
    expect(snowParsGlsl()).toContain('uniform vec4 tfSnow;');
    // no GLSL ES 3 keywords as names (`flat` broke the first draft)
    expect(/\bfloat (flat|smooth|sample|input|output)\b/.test(snowParsGlsl() + frag)).toBe(false);
  });
  it('refuses a three whose chunks lack the fields it writes', () => {
    const begin = 'vec3 geometryPosition = - vViewPosition;\nvec3 geometryNormal = normal;';
    const phys = 'material.diffuseContribution = x;\nmaterial.specularColorBlended = y;';
    expect(fieldsOk(begin, phys)).toBe(true);
    expect(fieldsOk(begin, 'material.diffuseColor = x;')).toBe(false);
    expect(fieldsOk('vec3 n = normal;', phys)).toBe(false);
  });
});
