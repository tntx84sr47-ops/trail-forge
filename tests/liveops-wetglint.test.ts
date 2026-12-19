import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GL2, facing, glintK, mirrorPoint, streakLen, wetglintOff } from '../client/src/render/wetglint-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-WETGLINT', () => {
  it('G1 only a wet ground mirrors: soaked or being rained on', () => {
    expect(glintK(0, 0)).toBe(0);
    expect(glintK(1, 0)).toBe(1);
    expect(glintK(0, 1)).toBe(1);
    expect(glintK(0.5, 0)).toBeGreaterThan(0);
    expect(glintK(0.5, 0)).toBeLessThan(1);
    expect(wetglintOff('?wetglint=0')).toBe(true);
    expect(wetglintOff('?wetglint=1')).toBe(false);
  });

  it('G2 the mirror point: equal angles in and out, on the line between the light and the eye', () => {
    // light 1.5 m up at x=0, eye 1.5 m up at x=10, flat ground at 0: the mirror point is half way
    const m = mirrorPoint(0, 1.5, 0, 0, 10, 1.5, 0);
    expect(m.x).toBeCloseTo(5, 9);
    expect(m.z).toBeCloseTo(0, 9);
    expect(m.d).toBeCloseTo(10, 9);
    expect(m.dx).toBeCloseTo(1, 9);
    // angles: tan(in) = hL / (m − light), tan(out) = hE / (eye − m)
    const q = mirrorPoint(0, 1.6, 0, 0, 0, 3.2, 12);
    expect(1.6 / q.z).toBeCloseTo(3.2 / (12 - q.z), 9);
    // a low eye pulls the mirror point toward it
    expect(mirrorPoint(0, 1.5, 0, 0, 10, 0.5, 0).x).toBeGreaterThan(5);
  });

  it('G3 the streak grows with distance (rough-mirror smear), within clamps', () => {
    expect(streakLen(0)).toBe(GL2.lenMin);
    expect(streakLen(100)).toBe(GL2.lenMax);
    expect(streakLen(20)).toBeCloseTo(GL2.lenK * 20, 9);
    expect(streakLen(20)).toBeGreaterThan(streakLen(10));
  });

  it('G4 a window behind its wall (facing away from the eye) casts no glint', () => {
    expect(facing(0, 1, 0, 1)).toBe(1);
    expect(facing(0, 1, 0, -1)).toBe(0);
    expect(facing(1, 0, 0, 1)).toBeGreaterThan(0); // seen side-on: a little
    expect(facing(1, 0, 0, 1)).toBeLessThan(1);
  });

  it('G5 wired: 3 marked lines after GFX-WINDOWSPILL; reads its panes; 1 additive draw; Low off; GLSL safe', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-WETGLINT\b/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('wetGlint.update(')).toBeGreaterThan(main.indexOf('windowSpill.update('));
    expect(main).toMatch(/wetGlint\.update\(game\.state, scene, windowSpill(, nightLights)?\)/);
    const src = read('render/wetglint.ts');
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).toMatch(/AdditiveBlending/);
    expect(src).toMatch(/spill\.panes\(\)/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/fx\.wet\.value/);
    expect(src).not.toMatch(/smoothstep\(1\., \.|\bdFdx\b|\bhalf\s*=|\binput\b|\boutput\b/);
    expect(read('render/windowspill.ts')).toMatch(/panes: \(\) => lastPanes/);
  });
});
