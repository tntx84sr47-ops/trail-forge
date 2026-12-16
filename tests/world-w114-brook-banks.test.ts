/**
 * WORLD W114 BROOK-BANKS — the wood along the v1 brook (shared/world/v1-brook-banks.ts): birches, scrub and tall plants
 * on both banks at their own distances from the water, more in the calm reaches, none in the water, a pond, on a
 * footpath, the camp, a village or a build; fallen trunks span the water with both ends on dry ground; the forest's test
 * refuses trees in the water and nowhere far from it; deterministic; nothing on v2.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { v1Paths } from '../shared/world/v1-paths.ts';
import { v1VillagesOf } from '../shared/world/v1-wayside.ts';
import { brookDist, pondAt, v1BrooksOf } from '../shared/world/v1-brook.ts';
import { V1_BANKS, brookBanks, pathEdgeDist, treeInBrook, type BankWorld } from '../shared/world/v1-brook-banks.ts';

const worldOf = (seed: number) => {
  const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const st = g.state;
  const c = createHeightContext(seed, 'moontrail', 1);
  const villages = v1VillagesOf(st);
  const w: BankWorld = { camp: st.camp, villages, built: [], paths: v1Paths(c, seed, villages) };
  return { g, st, c, w, brooks: v1BrooksOf(st) };
};

describe('W114 brook banks', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: bank wood at its distances, clear of water, paths, camp and villages; logs span the water`, () => {
      const { c, w, brooks } = worldOf(seed);
      expect(brooks.length).toBeGreaterThan(0);
      const plan = brookBanks(brooks, seed, w, c.heightAt, c.waterLevel);
      const metres = brooks.reduce((s, b) => s + b.length, 0);
      // a real bank wood: at least one tree / bush per ~25 m of brook, plants too
      expect(plan.counts.tree + plan.counts.bush).toBeGreaterThan(metres / 25);
      expect(plan.counts.plant).toBeGreaterThan(0);
      for (const p of plan.plants) {
        const d = brookDist(brooks, p.x, p.z);
        expect(d).toBeGreaterThan(0.25); // never in the water
        if (p.kind === 'tree') expect(d).toBeGreaterThan(V1_BANKS.treeNearM - 0.35);
        expect(d).toBeLessThan(V1_BANKS.farM + 4);
        expect(pathEdgeDist(w.paths, p.x, p.z)).toBeGreaterThanOrEqual(V1_BANKS.pathClearM);
        expect(Math.hypot(p.x - w.camp.x, p.z - w.camp.z)).toBeGreaterThan(V1_BANKS.campClearM);
        for (const v of w.villages) expect(Math.hypot(p.x - v.x, p.z - v.z)).toBeGreaterThan(v.r + V1_BANKS.villageClearM);
        for (const b of brooks) expect(pondAt(b, p.x, p.z)).toBeNull();
        expect(c.heightAt(p.x, p.z)).toBeGreaterThan(c.waterLevel);
      }
      // plants are nearest the water, then bushes, then trees (on average)
      const mean = (k: string) => { const l = plan.plants.filter((p) => p.kind === k); return l.reduce((s, p) => s + p.d, 0) / Math.max(1, l.length); };
      expect(mean('plant')).toBeLessThan(mean('tree'));
      for (const l of plan.logs) {
        expect(brookDist(brooks, l.x, l.z)).toBeLessThan(0.3); // the middle over the water
        const ex = Math.sin(l.yaw) * l.len / 2, ez = Math.cos(l.yaw) * l.len / 2;
        expect(brookDist(brooks, l.x + ex, l.z + ez)).toBeGreaterThan(0.35);
        expect(brookDist(brooks, l.x - ex, l.z - ez)).toBeGreaterThan(0.35);
      }
      // deterministic
      const once = brookBanks(brooks.slice(), seed, w, c.heightAt, c.waterLevel);
      expect(once.plants.map((p) => `${p.kind}${p.x.toFixed(2)},${p.z.toFixed(2)}`)).toEqual(plan.plants.map((p) => `${p.kind}${p.x.toFixed(2)},${p.z.toFixed(2)}`));
    });
  }

  it('the calm reaches are greener than the rapids (per metre)', () => {
    let calmN = 0, calmM = 0, fastN = 0, fastM = 0;
    for (const seed of [1, 42, 777, 5, 9]) {
      const { c, w, brooks } = worldOf(seed);
      const plan = brookBanks(brooks, seed, w, c.heightAt, c.waterLevel);
      for (const b of brooks) for (let i = 1; i < b.pts.length; i++) (b.pts[i]!.slope >= 0.055 ? (fastM += 1.5) : (calmM += 1.5));
      for (const p of plan.plants) {
        let best = Infinity, fast = false;
        for (const b of brooks) for (const q of b.pts) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < best) { best = d; fast = q.slope >= 0.055; } }
        if (fast) fastN++; else calmN++;
      }
    }
    if (fastM > 30) expect(calmN / calmM).toBeGreaterThan(fastN / fastM);
    expect(calmN).toBeGreaterThan(0);
  });

  it('the forest test: no tree in the water or a pond, trees allowed a few metres off and far away', () => {
    for (const seed of [1, 42, 777]) {
      const { brooks, c } = worldOf(seed);
      for (const b of brooks) {
        for (let i = 0; i < b.pts.length; i += 5) {
          const p = b.pts[i]!;
          if (c.heightAt(p.x, p.z) < c.waterLevel) continue;
          expect(treeInBrook(brooks, p.x, p.z)).toBe(true);
          const a = b.pts[Math.max(0, i - 1)]!, q = b.pts[Math.min(b.pts.length - 1, i + 1)]!;
          const L = Math.hypot(q.x - a.x, q.z - a.z) || 1, nx = -(q.z - a.z) / L, nz = (q.x - a.x) / L;
          const x = p.x + nx * (p.w / 2 + 4), z = p.z + nz * (p.w / 2 + 4);
          if (brookDist(brooks, x, z) > 2 && !b.ponds.some((pd) => Math.hypot(pd.x - x, pd.z - z) < 40)) expect(treeInBrook(brooks, x, z)).toBe(false);
        }
        for (const pd of b.ponds) expect(treeInBrook(brooks, pd.cells[0]!.x, pd.cells[0]!.z)).toBe(true);
      }
      expect(treeInBrook(brooks, c.camp.x, c.camp.z)).toBe(false);
      expect(treeInBrook([], 0, 0)).toBe(false);
    }
  });

  it('v2 has no brook, so no banks', () => {
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.1);
    const bs = v1BrooksOf(g.state);
    expect(bs).toEqual([]);
    expect(brookBanks(bs, 42, { camp: g.state.camp, villages: [], built: [], paths: [] }, g.heightAt, g.waterLevel).plants).toEqual([]);
  });
});
