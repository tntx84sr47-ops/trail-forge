import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { MistEnv } from '../client/src/render/mist-model';
import {
  WL,
  deepWater,
  flyK,
  leapArc,
  leapRate,
  nearShore,
  nextGap,
  pickSpot,
  riseRate,
  ringAt,
  rng,
  sheetsNear,
  waterField,
  waterlifeOff,
} from '../client/src/render/waterlife-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

// a round lake of radius 60 at the origin, level 0, bowl-shaped bed; dry land rises outside it
const lakeEnv: MistEnv = {
  rivers: [],
  height: (x, z) => Math.hypot(x, z) / 20 - 3,
  half: 500,
  lake: { x: 0, z: 0, level: 0, radius: 60, inLake: (x, z) => Math.hypot(x, z) < 60 },
};

describe('LIVEOPS GFX-WATERLIFE', () => {
  it('W1 fish rise most at dawn and dusk, little at noon and at night; none in a storm, few in rain', () => {
    expect(riseRate(0.28, 'clear')).toBeGreaterThan(3 * riseRate(0.5, 'clear'));
    expect(riseRate(0.755, 'clear')).toBeGreaterThan(3 * riseRate(0.5, 'clear'));
    expect(riseRate(0.5, 'clear')).toBeGreaterThan(riseRate(0.0, 'clear'));
    expect(riseRate(0.0, 'clear')).toBeGreaterThan(0);
    expect(riseRate(0.28, 'storm')).toBe(0);
    expect(riseRate(0.28, 'rain')).toBeLessThan(riseRate(0.28, 'clear') * 0.3);
    expect(leapRate(0.755, 'clear')).toBeLessThan(riseRate(0.755, 'clear') * 0.2); // leaps are rare
    expect(leapRate(0.755, 'clear')).toBeGreaterThan(0.5);
  });

  it('W3 dragonflies only on clear days, more in the wet season', () => {
    expect(flyK(0.5, 'clear', 'wet')).toBe(1);
    expect(flyK(0.5, 'clear', 'dry')).toBeLessThan(1);
    expect(flyK(0.5, 'rain', 'wet')).toBe(0);
    expect(flyK(0.5, 'fog', 'wet')).toBe(0);
    expect(flyK(0.2, 'clear', 'wet')).toBe(0);
    expect(flyK(0.9, 'clear', 'wet')).toBe(0);
  });

  it('a leap is a parabola, nose up going out and down coming in; a ring grows and fades', () => {
    expect(leapArc(0).h).toBe(0);
    expect(leapArc(0.5).h).toBeCloseTo(1);
    expect(leapArc(1).h).toBe(0);
    expect(leapArc(0.1).pitch).toBeGreaterThan(0);
    expect(leapArc(0.9).pitch).toBeLessThan(0);
    expect(ringAt(0).a).toBe(0);
    expect(ringAt(1).a).toBe(0);
    expect(ringAt(0.3).r).toBeGreaterThan(ringAt(0.1).r);
    expect(ringAt(0.2).a).toBeGreaterThan(ringAt(0.7).a);
  });

  it('spots: only on deep enough water, within reach of the camera; dragonflies keep near a shore', () => {
    const f = waterField(lakeEnv);
    const cam = { x: 70, z: 0 }; // on the east bank
    const near = sheetsNear(f, cam.x, cam.z);
    expect(near.length).toBeGreaterThan(0);
    const rand = rng(7);
    let n = 0;
    for (let i = 0; i < 300; i++) {
      const p = pickSpot(f, near, cam.x, cam.z, rand);
      if (!p) continue;
      n++;
      const d = Math.hypot(p.x - cam.x, p.z - cam.z);
      expect(d).toBeGreaterThanOrEqual(WL.near);
      expect(d).toBeLessThanOrEqual(WL.far);
      expect(lakeEnv.lake!.inLake(p.x, p.z)).toBe(true);
      expect(p.y - lakeEnv.height!(p.x, p.z)).toBeGreaterThanOrEqual(WL.minDepth);
    }
    expect(n).toBeGreaterThan(100);
    expect(deepWater(f, 59.5, 0, 0)).toBe(false); // the shallow rim
    expect(deepWater(f, 80, 0, 0)).toBe(false); // land
    expect(nearShore(f, { x: 55, z: 0, y: 0 })).toBe(true);
    expect(nearShore(f, { x: 0, z: 0, y: 0 })).toBe(false);
    // far from any water: nothing to pick
    expect(sheetsNear(f, 400, 400).length).toBe(0);
    expect(pickSpot(f, [], 400, 400, rand)).toBeNull();
  });

  it('Poisson gaps average 60/rate seconds; a zero rate never fires', () => {
    const r = rng(3);
    let s = 0;
    for (let i = 0; i < 4000; i++) s += nextGap(6, r);
    expect(s / 4000).toBeGreaterThan(8.5);
    expect(s / 4000).toBeLessThan(11.5);
    expect(nextGap(0, r)).toBe(Infinity);
  });

  it('?waterlife=0, budget and wiring: 1 draw, 0 lights, 3 marked hooks in main.ts', () => {
    expect(waterlifeOff('?waterlife=0')).toBe(true);
    expect(waterlifeOff('?a=1&waterlife=0')).toBe(true);
    expect(waterlifeOff('?waterlife=1')).toBe(false);
    const src = read('render/waterlife.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(1);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/); // GLSL reserved words
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-WATERLIFE/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-WATERLIFE/);
  });
});
