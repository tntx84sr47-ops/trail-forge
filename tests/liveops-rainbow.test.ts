import { describe, expect, it } from 'vitest';
import {
  bandAt, insideGlow, LINGER_S, MESH_IN, MESH_OUT, PRIMARY_IN, PRIMARY_OUT, rainbowOn, SECONDARY_GAIN, SECONDARY_IN, SECONDARY_OUT,
  spectrum, stepAmount, sunAllows, sunElevation, sunVec,
} from '../client/src/render/rainbow-model.ts';

/** GFX-RAINBOW: the pure rules (client/src/render/rainbow-model.ts has no three import). */
describe('GFX-RAINBOW optics', () => {
  it('primary bow ~41–42°, violet inside, red outside', () => {
    expect(PRIMARY_IN).toBeGreaterThan(40);
    expect(PRIMARY_OUT).toBeLessThan(43);
    const inner = bandAt(PRIMARY_IN + 0.05), outer = bandAt(PRIMARY_OUT - 0.05);
    expect(inner.t).toBeLessThan(0.1);
    expect(outer.t).toBeGreaterThan(0.9);
    expect(spectrum(inner.t)[2]).toBeGreaterThan(spectrum(inner.t)[1]); // violet/blue
    expect(spectrum(outer.t)[0]).toBeGreaterThan(0.9); // red
    expect(spectrum(outer.t)[2]).toBe(0);
    expect(spectrum(0.5)[1]).toBeGreaterThan(0.9); // green in the middle
  });
  it('secondary bow ~50–54°, colours reversed, fainter', () => {
    expect(SECONDARY_IN).toBeGreaterThan(49);
    expect(SECONDARY_OUT).toBeLessThan(55);
    expect(bandAt(SECONDARY_IN + 0.05).t).toBeGreaterThan(0.9); // red inside
    expect(bandAt(SECONDARY_OUT - 0.05).t).toBeLessThan(0.1); // violet outside
    const mid = (SECONDARY_IN + SECONDARY_OUT) / 2;
    expect(bandAt(mid).w).toBeCloseTo(SECONDARY_GAIN, 9);
    expect(bandAt((PRIMARY_IN + PRIMARY_OUT) / 2).w).toBe(1);
  });
  it("dark between the bows (Alexander's band) and nothing outside", () => {
    expect(bandAt(46).w).toBe(0);
    expect(insideGlow(46)).toBe(0);
    expect(bandAt(56).w).toBe(0);
    expect(bandAt(20).w).toBe(0);
  });
  it('the sky inside the primary is brighter, fading to zero at the mesh edge (no visible rim)', () => {
    expect(insideGlow(PRIMARY_IN - 0.01)).toBeGreaterThan(0.95);
    expect(insideGlow(MESH_IN)).toBe(0);
    expect(insideGlow(36)).toBeLessThan(insideGlow(39));
    expect(MESH_OUT).toBeGreaterThan(SECONDARY_OUT + 0.35);
  });
});

describe('GFX-RAINBOW sun', () => {
  it('sun direction matches sky.ts: up at noon, down at midnight, unit length', () => {
    for (const t of [0, 0.3, 0.5, 0.7, 0.9]) { const v = sunVec(t); expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 9); }
    expect(sunElevation(0.5)).toBeGreaterThan(80);
    expect(sunElevation(0)).toBeLessThan(-60);
  });
  it('a bow needs a low sun: mornings and evenings yes, noon and night no', () => {
    expect(sunAllows(sunElevation(0.3))).toBeGreaterThan(0.9);
    expect(sunAllows(sunElevation(0.7))).toBeGreaterThan(0.9);
    expect(sunAllows(sunElevation(0.5))).toBe(0);
    expect(sunAllows(sunElevation(0.95))).toBe(0);
    expect(sunAllows(43)).toBe(0);
    expect(sunAllows(-2)).toBe(0);
    expect(sunAllows(38)).toBeGreaterThan(0);
    expect(sunAllows(38)).toBeLessThan(sunAllows(20));
  });
});

describe('GFX-RAINBOW timing', () => {
  const run = (secs: number, rainbowT: (t: number) => number, weather = 'clear', start = { amount: 0, since: 1e9 }) => {
    let s = start;
    for (let t = 0; t < secs; t += 0.1) s = stepAmount(s.amount, s.since, rainbowT(t), weather, 0.1);
    return s;
  };
  it('fades in while the game timer runs', () => {
    expect(run(2, () => 18).amount).toBeGreaterThan(0.3);
    expect(run(15, () => 18).amount).toBeGreaterThan(0.95);
  });
  it('lingers after the timer ends, gone after LINGER_S', () => {
    const full = { amount: 1, since: 0 };
    expect(run(LINGER_S * 0.4, () => 0, 'clear', full).amount).toBeGreaterThan(0.9);
    expect(run(LINGER_S * 0.75, () => 0, 'clear', full).amount).toBeLessThan(0.7);
    expect(run(LINGER_S + 10, () => 0, 'clear', full).amount).toBeLessThan(0.01);
  });
  it('rain, storm or fog wipe it out (no sun)', () => {
    for (const w of ['rain', 'storm', 'fog']) expect(run(10, () => 18, w, { amount: 1, since: 0 }).amount).toBeLessThan(0.01);
  });
  it('a world loaded long after the last shower shows nothing', () => {
    expect(run(5, () => 0).amount).toBe(0);
  });
  it('?rainbow=0 turns it off', () => {
    expect(rainbowOn('?gpu=1')).toBe(true);
    expect(rainbowOn('?rainbow=0')).toBe(false);
  });
});
