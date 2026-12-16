import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { woodEnv } from '../client/src/render/woodcraft-env.ts';
import { partAt } from '../client/src/render/woodcraft-model.ts';
import { footprint, RUIN, ruinR, ruins, ruinsOn } from '../client/src/render/ruins-model.ts';

const env = (seed: number) => {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: woodEnv(g.state)!, seed: g.state.seed as number };
};

describe('GFX-RUINS placement', () => {
  it('finds deserted steadings and ruined towers on every probed world, capped', () => {
    for (const s of [1, 42, 777, 5]) {
      const { e, seed } = env(s);
      const rs = ruins(e, seed);
      const st = rs.filter((r) => r.kind === 'steading').length, tw = rs.filter((r) => r.kind === 'tower').length;
      expect(st).toBeGreaterThanOrEqual(3);
      expect(st).toBeLessThanOrEqual(RUIN.steading.cap);
      expect(tw).toBeGreaterThanOrEqual(1);
      expect(tw).toBeLessThanOrEqual(RUIN.tower.cap);
    }
  });

  it('keeps clear of the villages, the camp and each other, on even ground; deterministic', () => {
    const { e, seed } = env(42);
    const rs = ruins(e, seed);
    expect(ruins(e, seed)).toEqual(rs);
    for (const r of rs) {
      for (const v of e.villages) expect(Math.hypot(v.x - r.x, v.z - r.z)).toBeGreaterThanOrEqual(v.r + RUIN.villageClear);
      expect(Math.hypot(r.x - e.camp.x, r.z - e.camp.z)).toBeGreaterThanOrEqual(RUIN.campClear);
      for (const o of rs) if (o !== r) expect(Math.hypot(o.x - r.x, o.z - r.z)).toBeGreaterThanOrEqual(RUIN.gap);
      const ys = footprint(r.kind).map(([lx, lz]) => { const p = partAt(r, lx, lz); return e.height(p.x, p.z); });
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(r.kind === 'tower' ? RUIN.tower.relief : RUIN.steading.relief);
      expect(r.y).toBeLessThanOrEqual(RUIN.tower.maxY);
    }
  });

  it('a steading\'s door looks down the slope; the footprint covers the cottage and its yard', () => {
    const { e, seed } = env(1);
    for (const r of ruins(e, seed).filter((q) => q.kind === 'steading')) {
      const front = partAt(r, 0, 6), back = partAt(r, 0, -6);
      expect(e.height(front.x, front.z)).toBeLessThanOrEqual(e.height(back.x, back.z) + 0.05);
    }
    expect(ruinR('steading')).toBeGreaterThan(RUIN.cottage.w / 2);
    expect(footprint('tower').length).toBeGreaterThan(6);
  });

  it('?ruins=0 turns it off', () => {
    expect(ruinsOn('?ruins=0')).toBe(false);
    expect(ruinsOn('')).toBe(true);
  });
});
