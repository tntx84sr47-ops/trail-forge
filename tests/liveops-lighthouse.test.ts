import { describe, expect, it } from 'vitest';
import {
  BAND_H, bandAt, BANDS, beamYaw, dayFactor, easeLamp, flashAt, LAMP_Y, lampTarget, LANTERN_SIGNAL, lighthouseOn, MAP_ID, OFFSET_M,
  PERIOD_S, SHAFT_FROM, TOWER_H, towerSite,
} from '../client/src/render/lighthouse-model.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { questSites, questSitesV2 } from '../shared/quest-sites.ts';

/** GFX-LIGHTHOUSE: the pure rules (client/src/render/lighthouse-model.ts has no three import). */
describe('GFX-LIGHTHOUSE site', () => {
  it('Florida v2: the tower stands 13 m from the surf lantern, on the low (shore) side, on the ground, door facing the lantern', () => {
    for (const seed of [1, 42, 777]) {
      const ctx = createHeightContext(seed, MAP_ID, 2);
      const h = (x: number, z: number) => ctx.heightAt(x, z);
      const lantern = questSitesV2(seed, MAP_ID).find((s) => s.signal === LANTERN_SIGNAL);
      expect(lantern).toBeTruthy();
      const s = towerSite(lantern!, h);
      expect(Math.hypot(s.x - lantern!.x, s.z - lantern!.z)).toBeCloseTo(OFFSET_M, 6);
      expect(h(s.x, s.z)).toBeGreaterThanOrEqual(s.y - 1e-9); // plinth sits on its lowest corner, never floats
      expect(h(s.x, s.z) - s.y).toBeLessThan(1.5); // a coast, not a cliff
      // the door direction points back at the lantern
      expect(Math.abs(Math.sin(s.face) * OFFSET_M - (lantern!.x - s.x))).toBeLessThan(1e-6);
      expect(Math.abs(Math.cos(s.face) * OFFSET_M - (lantern!.z - s.z))).toBeLessThan(1e-6);
    }
  });
  it('v1 Florida has the surf lantern too (the tower is built on both world versions)', () => {
    expect(questSites(1).some((s) => s.signal === LANTERN_SIGNAL)).toBe(true);
  });
  it('picks the lowest of the 8 directions', () => {
    // ground falls toward +x: the tower goes east of the lantern
    const s = towerSite({ x: 0, z: 0 }, (x) => 10 - 0.1 * x);
    expect(s.x).toBeCloseTo(OFFSET_M, 6);
    expect(s.z).toBeCloseTo(0, 6);
    expect(s.face).toBeCloseTo(-Math.PI / 2, 6);
  });
});

describe('GFX-LIGHTHOUSE lamp', () => {
  it('dark by day in clear or cloudy weather, lit at night', () => {
    expect(lampTarget(0.5, 'clear')).toBe(0);
    expect(lampTarget(0.42, 'cloudy')).toBe(0);
    expect(lampTarget(0.0, 'clear')).toBe(1);
    expect(lampTarget(0.93, 'clear')).toBe(1);
    expect(dayFactor(0.5)).toBeCloseTo(1, 6);
  });
  it('switches on at dusk before full dark and off after dawn', () => {
    const tods = Array.from({ length: 101 }, (_, i) => 0.5 + i * 0.003);
    const v = tods.map((t) => lampTarget(t, 'clear'));
    for (let i = 1; i < v.length; i++) expect(v[i]!).toBeGreaterThanOrEqual(v[i - 1]! - 1e-12); // monotone into the night
    expect(lampTarget(0.74, 'clear')).toBeGreaterThan(0); // dusk: sun still up a little
  });
  it('lit by day in fog, a storm or rain (poor visibility)', () => {
    expect(lampTarget(0.5, 'fog')).toBe(1);
    expect(lampTarget(0.5, 'storm')).toBeGreaterThan(0.8);
    expect(lampTarget(0.5, 'rain')).toBeGreaterThan(0.5);
    expect(lampTarget(0.5, 'rain')).toBeLessThan(lampTarget(0.5, 'storm'));
  });
  it('eases toward the target in a few seconds, never overshoots', () => {
    let l = 0;
    for (let i = 0; i < 30; i++) { l = easeLamp(l, 1, 0.1); expect(l).toBeLessThanOrEqual(1); }
    expect(l).toBeGreaterThan(0.6);
    expect(l).toBeLessThan(0.7);
    expect(easeLamp(0.4, 1, -5)).toBe(0.4);
  });
});

describe('GFX-LIGHTHOUSE beams', () => {
  it('one turn every PERIOD_S', () => {
    expect(beamYaw(0)).toBe(0);
    expect(beamYaw(PERIOD_S / 4)).toBeCloseTo(Math.PI / 2, 9);
    expect(beamYaw(PERIOD_S * 3 + 1)).toBeCloseTo(beamYaw(1), 9);
    expect(beamYaw(-1)).toBeCloseTo(beamYaw(PERIOD_S - 1), 9);
  });
  it('flashes when either beam points at the viewer, dark across', () => {
    expect(flashAt(1, 1)).toBeCloseTo(1, 9);
    expect(flashAt(1 + Math.PI, 1)).toBeCloseTo(1, 9);
    expect(flashAt(1 + Math.PI / 2, 1)).toBeLessThan(1e-9);
    expect(flashAt(1.3, 1)).toBeLessThan(0.1); // a sharp sweep, not a glow
    // over a full turn a viewer sees two short flashes
    let lit = 0;
    for (let i = 0; i < 3600; i++) if (flashAt((i / 3600) * Math.PI * 2, 0.7) > 0.5) lit++;
    expect(lit / 3600).toBeGreaterThan(0.02);
    expect(lit / 3600).toBeLessThan(0.1);
  });
});

describe('GFX-LIGHTHOUSE tower', () => {
  it('white-red-white-red-white shaft below the lamp, lamp below the top', () => {
    expect([0, 1, 2, 3, 4].map((b) => bandAt(SHAFT_FROM + b * BAND_H + 0.1))).toEqual([0, 1, 0, 1, 0]);
    expect(SHAFT_FROM + BANDS * BAND_H).toBeLessThan(LAMP_Y - 1);
    expect(LAMP_Y).toBeLessThan(TOWER_H - 2);
  });
  it('?lighthouse=0 turns it off', () => {
    expect(lighthouseOn('')).toBe(true);
    expect(lighthouseOn('?gpu=1&world=2')).toBe(true);
    expect(lighthouseOn('?lighthouse=0')).toBe(false);
  });
});
