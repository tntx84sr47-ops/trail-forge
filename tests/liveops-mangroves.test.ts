import { describe, expect, it } from 'vitest';
import {
  BACK_MAX, BRIDGE_CLEAR, MAX_TREES, mangroveSpots, mangrovesOn, nearTrees, POOL_CLEAR, REGION, SPACING, type MangroveEnv,
} from '../client/src/render/mangroves-model.ts';
import { createHeightContext } from '../shared/terrain.ts';

const envOf = (seed: number): MangroveEnv => createHeightContext(seed, 'florida', 2).world2! as unknown as MangroveEnv;

/** GFX-MANGROVES: placement rules on real Florida v2 worlds (client/src/render/mangroves-model.ts has no three import). */
describe('GFX-MANGROVES placement', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: dozens of mangroves on the Warm Coast river banks, every rule kept`, () => {
      const env = envOf(seed);
      const all = mangroveSpots(env, seed);
      console.log(`[GFX-MANGROVES] seed ${seed}: ${all.length}`);
      expect(all.length).toBeGreaterThan(40);
      expect(all.length).toBeLessThanOrEqual(MAX_TREES);
      const sea = env.rivers.find((r) => r.outlet === 'sea')!;
      for (const m of all) {
        expect(env.regionAt(m.x, m.z).id).toBe(REGION);
        expect(env.roadAt(m.x, m.z)).toBeFalsy();
        for (const b of env.bridges) expect(Math.hypot(b.x - m.x, b.z - m.z)).toBeGreaterThanOrEqual(BRIDGE_CLEAR);
        if (env.pool) expect(Math.hypot(env.pool.x - m.x, env.pool.z - m.z)).toBeGreaterThanOrEqual(env.pool.r + POOL_CLEAR);
        expect(m.y).toBeCloseTo(env.heightAt(m.x, m.z), 9);
        // close to the river (bank or mouth), low above its water
        let best = Infinity, surf = 0;
        for (const p of sea.pts) { const d = Math.hypot(p.x - m.x, p.z - m.z); if (d < best) { best = d; surf = p.surface; } }
        expect(best).toBeLessThan(36);
        expect(m.y - surf).toBeLessThanOrEqual(BACK_MAX + 0.2); // nearest sample's surface: within one 6 m step
      }
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        expect(Math.hypot(all[i]!.x - all[j]!.x, all[i]!.z - all[j]!.z)).toBeGreaterThanOrEqual(SPACING - 1e-9);
      }
    });
  }
  it('deterministic per seed, different between seeds', () => {
    const a = mangroveSpots(envOf(42), 42), b = mangroveSpots(envOf(42), 42), c = mangroveSpots(envOf(7), 7);
    expect(a).toEqual(b);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });
  it('both banks are planted, and the sea end gets a thicket', () => {
    const env = envOf(42);
    const all = mangroveSpots(env, 42);
    const sea = env.rivers.find((r) => r.outlet === 'sea')!;
    const end = sea.pts[sea.pts.length - 1]!;
    expect(all.filter((m) => Math.hypot(m.x - end.x, m.z - end.z) < 36).length).toBeGreaterThan(5);
    // a crude side test along the middle reach
    let left = 0, right = 0;
    for (const m of all) {
      let bi = 0, bd = Infinity;
      sea.pts.forEach((p, i) => { const d = Math.hypot(p.x - m.x, p.z - m.z); if (d < bd) { bd = d; bi = i; } });
      const p = sea.pts[Math.min(bi, sea.pts.length - 2)]!, q = sea.pts[Math.min(bi, sea.pts.length - 2) + 1]!;
      const cross = (q.x - p.x) * (m.z - p.z) - (q.z - p.z) * (m.x - p.x);
      if (cross > 0) left++; else right++;
    }
    expect(left).toBeGreaterThan(10);
    expect(right).toBeGreaterThan(10);
  });
  it('nearTrees keeps only the trees within reach', () => {
    const all = mangroveSpots(envOf(42), 42);
    const near = nearTrees(all, 600, 420, 120);
    expect(near.length).toBeGreaterThan(0);
    expect(near.length).toBeLessThan(all.length);
    for (const m of near) expect(Math.hypot(m.x - 600, m.z - 420)).toBeLessThanOrEqual(120);
  });
  it('?mangroves=0 turns them off', () => {
    expect(mangrovesOn('?gpu=1')).toBe(true);
    expect(mangrovesOn('?mangroves=0')).toBe(false);
  });
});
