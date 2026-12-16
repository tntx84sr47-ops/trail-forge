/**
 * GFX-MIST M1 (client/src/render/mist-model.ts + mist-env.ts, no three import): mist is thickest just after sunrise,
 * gone by noon, light in the evening, everywhere in fog, thicker on soaked ground, torn by wind and cleared by a storm;
 * its sheets lie on the v2 rivers (on the channel, at the water surface) and over the lake (inside it, at its level).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { CAP, LOW, MIST, capLevel, capSheets, lowSheets, lowlandShare, mistLevel, mistOn, waterSheets } from '../client/src/render/mist-model.ts';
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
      const pools = all.filter((s) => (e.pools ?? []).some((p) => p.x === s.x && p.z === s.z)); // GFX-TARNS T3
      const rivers = all.filter((s) => !lake.includes(s) && !pools.includes(s));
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

  it('M2: mist pools in the hollows (off the lake and the rivers), the cloud cap sits on the high Ridge', () => {
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.25);
    const e = mistEnv(g.state)!;
    const lows = lowSheets(e);
    expect(lows.length).toBeGreaterThan(20);
    for (const s of lows) {
      const y = e.height!(s.x, s.z);
      let ring = 0;
      for (let i = 0; i < 8; i++) ring += e.height!(s.x + Math.cos((i * Math.PI) / 4) * LOW.ring, s.z + Math.sin((i * Math.PI) / 4) * LOW.ring);
      expect(ring / 8 - y).toBeGreaterThanOrEqual(LOW.depth);
      expect(s.y).toBeCloseTo(y + 0.2, 6);
      expect(Math.hypot(s.x - e.lake!.x, s.z - e.lake!.z)).toBeGreaterThanOrEqual(e.lake!.radius + LOW.lakeClear);
      expect(s.r).toBeGreaterThanOrEqual(LOW.rMin);
      expect(s.r).toBeLessThanOrEqual(LOW.rMax);
      for (const r of e.rivers) for (const p of r.pts) expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeGreaterThanOrEqual(LOW.rMin);
    }
    const caps = capSheets(e);
    expect(caps.length).toBeGreaterThan(20);
    for (const s of caps) {
      expect(e.height!(s.x, s.z)).toBeGreaterThanOrEqual(CAP.above);
      expect(s.y).toBeGreaterThanOrEqual(CAP.base);
    }
    // the cap: down in fog and rain, still there in a storm, only a wisp on a clear dawn, none at a clear noon
    expect(capLevel(0.5, 'fog')).toBe(1);
    expect(capLevel(0.5, 'rain')).toBeGreaterThan(0.6);
    expect(capLevel(0.5, 'storm')).toBeGreaterThan(0.5);
    expect(capLevel(0.27, 'clear')).toBeGreaterThan(0.2);
    expect(capLevel(0.5, 'clear')).toBeLessThan(0.001);
    // the hollows only fill when the water's mist is thick
    expect(lowlandShare(0.3)).toBe(0);
    expect(lowlandShare(0.9)).toBeGreaterThan(lowlandShare(0.6));
    expect(lowlandShare(1)).toBeLessThanOrEqual(1);
  });

  it('reach per quality; ?mist=0', () => {
    expect(MIST.reach.low).toBe(0);
    expect(MIST.reach.medium!).toBeLessThan(MIST.reach.high!);
    expect(mistOn('?mist=0')).toBe(false);
    expect(mistOn('')).toBe(true);
  });

  it('the family (v1) world: mist on its lake and brooks (WORLD v1MistEnv)', () => {
    const g = createGame({ seed: 42, worldV: 1 } as never);
    g.tick(0.25);
    const e = mistEnv(g.state);
    expect(e).not.toBeNull();
    const all = waterSheets(e!);
    expect(all.length).toBeGreaterThan(10);
    expect(all.some((s) => s.r > 14)).toBe(true);
  });
});

describe('GFX-TARNS T3: mist on the tarns', () => {
  it('the v2 env carries the tarns as pools; each gets a water sheet at its level, and no hollow sheet doubles it', () => {
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.25);
    const e = mistEnv(g.state)!;
    expect(e.pools!.length).toBeGreaterThan(0);
    const water = waterSheets(e);
    for (const p of e.pools!) {
      const s = water.find((q) => q.x === p.x && q.z === p.z)!;
      expect(s).toBeTruthy();
      expect(s.y).toBe(p.level);
      expect(s.r).toBeGreaterThanOrEqual(MIST.rMin);
    }
    for (const s of lowSheets(e)) for (const p of e.pools!) expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeGreaterThanOrEqual(p.r + LOW.rMin);
    // the family (v1) world has no tarns
    const g1 = createGame({ seed: 42, worldV: 1 } as never);
    g1.tick(0.25);
    expect(mistEnv(g1.state)?.pools ?? []).toEqual([]);
  });
});
