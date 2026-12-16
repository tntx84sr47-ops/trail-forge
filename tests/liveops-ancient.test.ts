import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { woodEnv } from '../client/src/render/woodcraft-env.ts';
import { ANCIENT, ancientOn, monuments, stonesOf } from '../client/src/render/ancient-model.ts';

const env = (seed: number) => {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: woodEnv(g.state)!, seed: g.state.seed as number };
};

describe('GFX-ANCIENT placement', () => {
  it('finds stone circles, standing stones, barrows and dolmens, capped per world', () => {
    for (const s of [1, 42, 777]) {
      const { e, seed } = env(s);
      const ms = monuments(e, seed);
      expect(ms.length).toBeGreaterThanOrEqual(6);
      for (const k of ['circle', 'menhir', 'barrow', 'dolmen'] as const) {
        const n = ms.filter((m) => m.kind === k).length;
        expect(n).toBeLessThanOrEqual(ANCIENT.cap[k]);
      }
      expect(new Set(ms.map((m) => m.kind)).size).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps clear of the villages, the camp, each other; below the snow; deterministic', () => {
    const { e, seed } = env(42);
    const ms = monuments(e, seed);
    expect(monuments(e, seed)).toEqual(ms);
    for (const m of ms) {
      for (const v of e.villages) expect(Math.hypot(v.x - m.x, v.z - m.z)).toBeGreaterThanOrEqual(v.r + ANCIENT.villageClear);
      expect(Math.hypot(m.x - e.camp.x, m.z - e.camp.z)).toBeGreaterThanOrEqual(ANCIENT.campClear);
      expect(m.y).toBeLessThanOrEqual(ANCIENT.maxY);
      for (const o of ms) if (o !== m) expect(Math.hypot(o.x - m.x, o.z - m.z)).toBeGreaterThanOrEqual(ANCIENT.gap);
    }
  });

  it('builds the stones of each kind', () => {
    const H = (k: number) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const c = stonesOf('circle', 0, 0, 0.7, H);
    expect(c.stones.length).toBeGreaterThanOrEqual(9);
    expect(c.stones.length).toBeLessThanOrEqual(14);
    for (const s of c.stones) expect(Math.abs(Math.hypot(s.x, s.z) - c.r)).toBeLessThan(0.01);
    expect(stonesOf('menhir', 0, 0, 0, H).stones.length).toBeLessThanOrEqual(2);
    const d = stonesOf('dolmen', 5, 5, 1, H);
    expect(d.stones).toHaveLength(3);
    const b = stonesOf('barrow', 0, 0, 0, H);
    expect(b.stones.length).toBeGreaterThan(8);
    for (const s of b.stones) expect(s.fallen).toBe(false);
  });

  it('?ancient=0 turns it off', () => {
    expect(ancientOn('?ancient=0')).toBe(false);
    expect(ancientOn('?gpu=1')).toBe(true);
  });
});
