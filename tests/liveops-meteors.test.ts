import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { METEOR, aroundRadiant, dirOf, meteorGap, meteorLight, meteorPlan, meteorRate, meteorsOff, nightK, radiantFor } from '../client/src/render/meteors-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const ang = (a: number[], b: number[]) => Math.acos(Math.min(1, Math.max(-1, dot(a, b))));

describe('LIVEOPS GFX-METEORS', () => {
  it('only on clear nights; the dry season is the shower season', () => {
    expect(nightK(0.5)).toBe(0);
    expect(nightK(0)).toBe(1);
    expect(meteorRate(0.5, 'dry', 'clear')).toBe(0);
    expect(meteorRate(0.0, 'dry', 'clear')).toBeGreaterThan(meteorRate(0.0, 'wet', 'clear'));
    for (const w of ['rain', 'storm', 'fog'] as const) expect(meteorRate(0, 'dry', w)).toBe(0);
    expect(meteorRate(0.76, 'dry', 'clear')).toBe(0); // dusk is still too light
  });

  it('gaps are exponential with the right mean; none when the rate is 0', () => {
    expect(meteorGap(0.5, 0)).toBe(Infinity);
    let sum = 0;
    const N = 2000;
    for (let i = 1; i <= N; i++) sum += meteorGap(i / (N + 1), 6);
    expect(sum / N).toBeGreaterThan(9); // mean 60/6 = 10 s
    expect(sum / N).toBeLessThan(11);
    expect(meteorGap(1, 6)).toBeCloseTo(0);
  });

  it('streaks start ≥12° up, run straight away from the radiant, lengths and durations in range', () => {
    const R = radiantFor(12345);
    expect(Math.asin(R[1])).toBeGreaterThan(0.6);
    let fire = 0;
    for (let n = 0; n < 300; n++) {
      const p = meteorPlan(77, n, R);
      expect(meteorPlan(77, n, R)).toEqual(p);
      expect(Math.asin(p.a[1])).toBeGreaterThanOrEqual(METEOR.minStartEl - 1e-9);
      expect(ang(p.b, R)).toBeGreaterThan(ang(p.a, R)); // away from the radiant
      const len = ang(p.a, p.b);
      if (p.fire) {
        fire++;
        expect(len).toBeGreaterThan(METEOR.fireLenMin - 1e-6);
        expect(p.dur).toBeGreaterThanOrEqual(METEOR.fireDurMin);
      } else {
        expect(len).toBeGreaterThan(METEOR.lenMin - 1e-6);
        expect(len).toBeLessThan(METEOR.lenMax + 1e-6);
        expect(p.dur).toBeLessThanOrEqual(METEOR.durMax);
      }
    }
    expect(fire).toBeGreaterThan(3);
    expect(fire).toBeLessThan(40);
  });

  it('aroundRadiant keeps the angular distance; dirOf is a unit vector', () => {
    const R = dirOf(1, 0.9);
    for (const d of [0.2, 0.7, 1.1]) for (const phi of [0, 2, 4]) expect(ang(aroundRadiant(R, d, phi), R)).toBeCloseTo(d, 5);
    const v = dirOf(2, 0.3);
    expect(Math.hypot(...v)).toBeCloseTo(1);
  });

  it('light rises, flares near the end and snaps out; fireballs flare harder', () => {
    expect(meteorLight(0, false)).toBe(0);
    expect(meteorLight(1, false)).toBe(0);
    expect(meteorLight(0.05, false)).toBeLessThan(meteorLight(0.5, false));
    expect(meteorLight(0.7, false)).toBeGreaterThan(meteorLight(0.5, false));
    expect(meteorLight(0.78, true)).toBeGreaterThan(meteorLight(0.7, false));
  });

  it('?meteors=0 and wiring: 1 draw, 0 lights, 3 marked hooks', () => {
    expect(meteorsOff('?meteors=0')).toBe(true);
    expect(meteorsOff('?x=1&meteors=0')).toBe(true);
    expect(meteorsOff('?meteors=1')).toBe(false);
    const src = read('render/meteors.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(1);
    expect(src).toMatch(/castShadow = false/);
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-METEORS/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-METEORS/);
  });
});
