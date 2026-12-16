import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { woodEnv } from '../client/src/render/woodcraft-env.ts';
import { wallEnv } from '../client/src/render/quarry-env.ts';
import { TreeIndex } from '../client/src/render/windthrow-model.ts';
import { partAt } from '../client/src/render/woodcraft-model.ts';
import { liveopsSites } from '../client/src/render/liveops-sites.ts';
import { ducksOf, padsOf, POND, ponds, pondsOn, reedsOf, shoreR } from '../client/src/render/ponds-model.ts';

const world = (seed: number) => {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  const e = woodEnv(g.state)!;
  const fields = wallEnv(g.state)?.fields ?? [];
  const trees = new TreeIndex([]);
  const s = liveopsSites(e, g.state.seed as number, trees, fields);
  return { e, seed: g.state.seed as number, fields, s, list: ponds(e, g.state.seed as number, trees, s.all, fields, s.meadows, s.shielings) };
};

describe('GFX-PONDS placement', () => {
  it('a village pond in a hollow by most villages, stock ponds by the shielings', () => {
    let village = 0, stock = 0;
    for (const sd of [1, 42, 777, 5]) {
      const w = world(sd);
      expect(w.list.filter((p) => p.kind === 'village').length).toBeGreaterThanOrEqual(2);
      village += w.list.filter((p) => p.kind === 'village').length;
      stock += w.list.filter((p) => p.kind === 'stock').length;
    }
    expect(village).toBeGreaterThanOrEqual(10);
    expect(stock).toBeGreaterThanOrEqual(4);
  });

  it('the water lies in the ground: under the level inside the shore, the shore holds it; stock ponds dammed within limits', () => {
    const { e, list } = world(1);
    for (const p of list) {
      expect(p.radii).toHaveLength(POND.rays);
      for (let i = 0; i < POND.rays; i++) {
        const t = (i / POND.rays) * Math.PI * 2, r = shoreR(p, t);
        // half way in: under the water
        const m = partAt(p, Math.sin(t) * r * 0.5, Math.cos(t) * r * 0.5);
        expect(e.height(m.x, m.z)).toBeLessThan(p.level + 0.02);
        if (p.kind === 'village') {
          // at the shore the ground has risen to the water
          const s = partAt(p, Math.sin(t) * (r + 0.5), Math.cos(t) * (r + 0.5));
          expect(e.height(s.x, s.z)).toBeGreaterThan(p.level - 0.5);
        } else expect(p.dam[i]!).toBeLessThanOrEqual(POND.stock.maxDam);
      }
    }
  });

  it('clear of the other LIVEOPS sites, the camp and each other; deterministic', () => {
    const { e, list, s, seed, fields } = world(777);
    const trees = new TreeIndex([]);
    expect(ponds(e, seed, trees, s.all, fields, s.meadows, s.shielings)).toEqual(list);
    for (const p of list) {
      const R = Math.max(...p.radii);
      for (const o of s.all) expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeGreaterThanOrEqual(o.r + Math.min(R, p.r));
      expect(Math.hypot(p.x - e.camp.x, p.z - e.camp.z)).toBeGreaterThan(POND.campClear);
      for (const q of list) if (q !== p) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(p.r + q.r);
    }
  });

  it('reeds leave the gap open; pads and ducks on the water of a village pond', () => {
    const { list, seed } = world(42);
    const v = list.find((p) => p.kind === 'village')!;
    const reeds = reedsOf(v, seed);
    expect(reeds.length).toBeGreaterThan(5);
    for (const r of reeds) expect(Math.abs(Math.atan2(r.x, r.z))).toBeGreaterThanOrEqual(POND.gapHalf - 1e-9);
    for (const d of ducksOf(v, seed)) expect(Math.hypot(d.x, d.z)).toBeLessThan(shoreR(v, Math.atan2(d.x, d.z)));
    for (const q of padsOf(v, seed)) expect(Math.hypot(q.x, q.z)).toBeLessThan(shoreR(v, Math.atan2(q.x, q.z)));
    expect(ducksOf(v, seed).length).toBeGreaterThanOrEqual(POND.ducks[0]);
    expect(pondsOn('?ponds=0')).toBe(false);
    expect(pondsOn('')).toBe(true);
  });
});
