/**
 * GFX-MIST M1 (client/src/render/mist-model.ts + mist-env.ts, no three import): mist is thickest just after sunrise,
 * gone by noon, light in the evening, everywhere in fog, thicker on soaked ground, torn by wind and cleared by a storm;
 * its sheets lie on the v2 rivers (on the channel, at the water surface) and over the lake (inside it, at its level).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { MIST, mistLevel, mistOn, waterSheets } from '../client/src/render/mist-model.ts';
import { mistEnv } from '../client/src/render/mist-env.ts';

describe('GFX-MIST M1: mist on the water', () => {
  it('the day: thick at sunrise, burnt off by noon, light in the evening, some at night', () => {
    const dawn = mistLevel(0.27, 'clear', 0.2);
    expect(dawn).toBeGreaterThan(0.8);
    expect(mistLevel(0.33, 'clear', 0.2)).toBeLessThan(dawn);
    expect(mistLevel(0.33, 'clear', 0.2)).toBeGreaterThan(0.1);
    expect(mistLevel(0.5, 'clear', 0.2)).toBeLessThan(0.001);
    expect(mistLevel(0.6, 'clear', 0.2)).toBeLessThan(0.001);
    expect(mistLevel(0.79, 'clear', 0.2)).toBeGreaterThan(0.2);
    expect(mistLevel(0.79, 'clear', 0.2)).toBeLessThan(dawn);
    expect(mistLevel(0.1, 'clear', 0.2)).toBeGreaterThan(0.4);
    // continuous: no jump between two minutes of game time
    for (let t = 0; t < 1; t += 0.001) expect(Math.abs(mistLevel(t + 0.001, 'clear', 0.2) - mistLevel(t, 'clear', 0.2))).toBeLessThan(0.08);
  });

  it('the weather: fog everywhere, rain and wet ground thicken it, wind tears it, a storm clears it', () => {
    expect(mistLevel(0.5, 'fog', 0.2)).toBeGreaterThan(0.9);
    expect(mistLevel(0.5, 'rain', 0.2)).toBeGreaterThan(0.25);
    expect(mistLevel(0.3, 'clear', 0.2, 1)).toBeGreaterThan(mistLevel(0.3, 'clear', 0.2, 0));
    expect(mistLevel(0.27, 'clear', 0.9)).toBeLessThan(mistLevel(0.27, 'clear', 0.2) * 0.6);
    expect(mistLevel(0.27, 'storm', 0.6)).toBeLessThan(0.15);
    for (const w of ['clear', 'rain', 'storm', 'fog']) for (let t = 0; t < 1; t += 0.05) {
      const m = mistLevel(t, w, 0.5, 1);
      expect(m).toBeGreaterThanOrEqual(0);
      expect(m).toBeLessThanOrEqual(1);
    }
  });

  for (const seed of [1, 42]) {
    it(`seed ${seed}: sheets on the rivers and over the lake`, () => {
      const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
      g.tick(0.25);
      const e = mistEnv(g.state)!;
      const all = waterSheets(e);
      const lake = all.filter((s) => s.y === e.lake!.level && s.r === MIST.lakeStep * 0.8);
      const rivers = all.filter((s) => !lake.includes(s));
      expect(lake.length).toBeGreaterThan(8);
      expect(rivers.length).toBeGreaterThan(80);
      for (const s of lake) expect(e.lake!.inLake(s.x, s.z)).toBe(true);
      for (const s of rivers) {
        expect(e.lake!.inLake(s.x, s.z)).toBe(false);
        // on a river's centre line, at its surface
        const hit = e.rivers.some((r) => r.pts.some((p) => p.x === s.x && p.z === s.z && p.surface === s.y));
        expect(hit).toBe(true);
        expect(s.r).toBeGreaterThanOrEqual(MIST.rMin);
      }
      expect(waterSheets(mistEnv(g.state)!)).toEqual(all);
    });
  }

  it('reach per quality; ?mist=0', () => {
    expect(MIST.reach.low).toBe(0);
    expect(MIST.reach.medium!).toBeLessThan(MIST.reach.high!);
    expect(mistOn('?mist=0')).toBe(false);
    expect(mistOn('')).toBe(true);
  });
});
