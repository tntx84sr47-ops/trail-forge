/**
 * GFX-SPRINGS S1 (client/src/render/springs-model.ts + springs-env.ts, no three import): springs rise at the foot of a
 * steeper slope, away from water and the camp, off roads and keep circles; each rill runs downhill and widens; the
 * ring stones leave the lip open; deterministic per world.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { PLANTS, SPRING, cellSpring, fall, springPlants, springs, springsOn, waterPts } from '../client/src/render/springs-model.ts';
import { springEnv } from '../client/src/render/springs-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: springEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-SPRINGS S1: hillside springs and their rills', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: springs at slope feet, rills running downhill, clear of everything`, () => {
      const { e, seed: s } = env(seed);
      const list = springs(e, s);
      expect(list.length).toBeGreaterThan(15);
      expect(list.length).toBeLessThan(120);
      for (const sp of list) {
        const f = fall(e, sp.x, sp.z);
        expect(f.deg).toBeGreaterThanOrEqual(SPRING.atMin);
        expect(f.deg).toBeLessThanOrEqual(SPRING.atMax);
        expect(fall(e, sp.x - f.dx * SPRING.upRun, sp.z - f.dz * SPRING.upRun).deg).toBeGreaterThanOrEqual(SPRING.upMin);
        expect(Math.hypot(sp.x - e.camp.x, sp.z - e.camp.z)).toBeGreaterThanOrEqual(SPRING.campClear);
        expect(e.road(sp.x, sp.z)).toBe(false);
        expect(e.keep.some((k) => Math.hypot(k.x - sp.x, k.z - sp.z) < k.r + sp.r)).toBe(false);
        expect(sp.r).toBeGreaterThanOrEqual(SPRING.rMin);
        expect(sp.r).toBeLessThanOrEqual(SPRING.rMax);
        // the rill: downhill overall, never climbing much, wider at its end
        const r = sp.rill;
        expect(r.length).toBeGreaterThanOrEqual(4);
        expect(e.height(r[r.length - 1]!.x, r[r.length - 1]!.z)).toBeLessThan(e.height(r[0]!.x, r[0]!.z));
        for (let i = 1; i < r.length; i++) expect(e.height(r[i]!.x, r[i]!.z)).toBeLessThanOrEqual(e.height(r[i - 1]!.x, r[i - 1]!.z) + 0.005);
        expect(r[r.length - 1]!.w).toBeGreaterThanOrEqual(r[0]!.w);
        expect(r.length * SPRING.step).toBeLessThanOrEqual(SPRING.maxLen + SPRING.step * 2);
        // ring stones round the pool, the lip toward the rill left open
        expect(sp.stones.length).toBeGreaterThan(5);
        const lip = Math.atan2(r[0]!.x - sp.x, r[0]!.z - sp.z);
        for (const st of sp.stones) {
          const d = Math.hypot(st.x - sp.x, st.z - sp.z);
          expect(d).toBeGreaterThan(sp.r);
          expect(d).toBeLessThan(sp.r + 0.5);
          const a = Math.atan2(st.x - sp.x, st.z - sp.z);
          expect(Math.abs(Math.atan2(Math.sin(a - lip), Math.cos(a - lip)))).toBeGreaterThan(0.25);
        }
      }
      const w = waterPts(e);
      expect(cellSpring(e, s, 3, -2, w)).toEqual(cellSpring(e, s, 3, -2, w));
    });
  }

  it('none on flat ground or a plain slope; ?springs=0 turns it off; none on Low', () => {
    const base = { rivers: [], height: () => 5, ok: () => true, blocked: () => false, road: () => false, keep: [], camp: { x: 1e6, z: 0 }, density: () => 0 };
    expect(springs(base, 1, 400).length).toBe(0);
    // an even 20° slope has no foot to rise at
    expect(springs({ ...base, height: (x: number) => x * 0.36 + 100 }, 1, 400).length).toBe(0);
    // a steep slope easing into a gentle one: the spring line
    const foot = (x: number) => (x < 0 ? -x * 0.3 : -x * 0.06) + 60;
    expect(springs({ ...base, height: foot }, 3, 400).length).toBeGreaterThan(0);
    expect(springsOn('')).toBe(true);
    expect(springsOn('?springs=0')).toBe(false);
    expect(SPRING.view.low).toBe(0);
  });
});

describe('GFX-SPRINGS S2: what grows round a spring', () => {
  it('ferns on the bank above the pool, marigolds by the rim and the rill, none in the water or on a stone', () => {
    const { e, seed: s } = env(1);
    let ferns = 0, golds = 0;
    for (const sp of springs(e, s)) {
      const ps = springPlants(sp, s);
      expect(springPlants(sp, s)).toEqual(ps);
      const lip = Math.atan2(sp.rill[0]!.x - sp.x, sp.rill[0]!.z - sp.z);
      for (const p of ps) {
        expect(Math.hypot(p.x - sp.x, p.z - sp.z)).toBeGreaterThan(sp.r); // never in the pool
        for (const st of sp.stones) expect(Math.hypot(st.x - p.x, st.z - p.z)).toBeGreaterThanOrEqual(st.s + 0.15 - 1e-9);
        // off the rill's water line
        for (const q of sp.rill.slice(0, Math.ceil(PLANTS.rillRun / SPRING.step) + 2)) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(q.w * 0.5);
        if (p.kind === 'fern') {
          ferns++;
          const a = Math.atan2(p.x - sp.x, p.z - sp.z);
          expect(Math.abs(Math.atan2(Math.sin(a - lip), Math.cos(a - lip)))).toBeGreaterThan(Math.PI / 2 - 0.5); // the far side from the lip
        } else golds++;
      }
    }
    expect(ferns).toBeGreaterThan(30);
    expect(golds).toBeGreaterThan(60);
  });
});
