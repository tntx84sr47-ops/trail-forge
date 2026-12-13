/* LIVEOPS PERF-HABITAT-BUDGET: habitat-live plants keep the nearest ones until a per-quality triangle budget
   (docs/perf/PERF-ATTRIB-2026-12-13.md: forest at high = 760 plants / 184.6k triangles before). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { HABITAT_TRI_BUDGET, budgetPoints, keepWithinTris, plantTris } from '../client/src/render/habitat-budget.ts';
import { habitatPatch, LIMITS } from '../client/src/render/gfx/habitat-art-data.mjs';

/** Triangles per plant measured on main 71839ea (habitatPlantGeometry position.count / 3). */
const TRIS: Record<string, number> = { bunchgrass: 63, wildflower: 240, palmetto: 266, fern: 280, sapling: 318, deadwood: 30, sedge: 51, cattail: 113, reed: 153, scrub: 274, dunegrass: 63, lilypad: 30 };
const fakeGeo = (kind: never) => ({ getAttribute: () => ({ count: TRIS[kind as string]! * 3 }), index: null, dispose: () => {} });
const flat = () => ({ y: 10, slope: 0 });
const patch = (region: 'forest' | 'meadow', quality: 'medium' | 'high' | 'ultra') =>
  habitatPatch({ seed: 345, cx: 0, cz: 0, region, quality, sample: flat }).slice(0, LIMITS.ultra);
const trisOf = (ps: { kind: string }[]) => ps.reduce((s, p) => s + TRIS[p.kind]!, 0);

describe('LIVEOPS habitat triangle budget', () => {
  it('keeps the nearest-first prefix that fits, never more than the budget', () => {
    const pts = [{ kind: 'fern' }, { kind: 'fern' }, { kind: 'bunchgrass' }, { kind: 'sapling' }];
    expect(keepWithinTris(pts, (k) => TRIS[k]!, 900)).toEqual(pts.slice(0, 3)); // 280+280+63 = 623; +318 = 941 > 900
    expect(keepWithinTris(pts, (k) => TRIS[k]!, 940)).toHaveLength(3);
    expect(keepWithinTris(pts, (k) => TRIS[k]!, 941)).toHaveLength(4);
    expect(keepWithinTris(pts, (k) => TRIS[k]!, 100)).toHaveLength(0);
    expect(keepWithinTris(pts, (k) => TRIS[k]!, 1e9)).toBe(pts); // untouched when it fits
  });

  it('forest at high was far over the budget; now it fits and only the far plants go', () => {
    const all = patch('forest', 'high');
    expect(all.length).toBe(LIMITS.high);
    expect(trisOf(all)).toBeGreaterThan(150_000);
    const kept = budgetPoints(all, 'high', fakeGeo);
    expect(trisOf(kept)).toBeLessThanOrEqual(HABITAT_TRI_BUDGET.high);
    expect(kept.length).toBeGreaterThan(200);
    const far = Math.max(...kept.map((p) => p.distance));
    const dropped = all.slice(kept.length);
    expect(Math.min(...dropped.map((p) => p.distance))).toBeGreaterThanOrEqual(far);
    expect(far).toBeGreaterThan(7); // forest at high: the whole undergrowth within ~7.7 m of the hero stays (radius 18 m)
  });

  it('every region fits at medium/high/ultra and keeps the near ring whole; lake water plants stay whole at high', () => {
    // open flat ground is the worst case (a village's roads and houses block cells: 58.7k measured there at high)
    const radius: Record<string, number> = {};
    for (const region of ['meadow', 'forest', 'lake', 'ridge', 'lighthouse'] as const)
      for (const q of ['medium', 'high', 'ultra'] as const) {
        const all = habitatPatch({ seed: 345, cx: 0, cz: 0, region, quality: q, sample: flat });
        const kept = budgetPoints(all, q, fakeGeo);
        expect(trisOf(kept), `${region}/${q}`).toBeLessThanOrEqual(HABITAT_TRI_BUDGET[q]);
        radius[`${region}/${q}`] = kept.length === all.length ? 18 : Math.max(...kept.map((p) => p.distance));
      }
    for (const [k, r] of Object.entries(radius)) expect(r, k).toBeGreaterThan(k.endsWith('medium') ? 5 : 7);
    expect(radius['lake/high']).toBe(18);
    expect(HABITAT_TRI_BUDGET.medium).toBeLessThan(HABITAT_TRI_BUDGET.high);
    expect(HABITAT_TRI_BUDGET.high).toBeLessThan(HABITAT_TRI_BUDGET.ultra);
  });

  it('counts a kind once and disposes the counting geometry', () => {
    let made = 0;
    let disposed = 0;
    const make = () => {
      made++;
      return { getAttribute: () => ({ count: 9 }), index: null, dispose: () => void disposed++ };
    };
    expect(plantTris('test-kind', make)).toBe(3);
    expect(plantTris('test-kind', make)).toBe(3);
    expect([made, disposed]).toEqual([1, 1]);
  });

  it('HabitatArtView calls the budget hook (marked LIVEOPS lines)', () => {
    const src = readFileSync('client/src/render/gfx/habitat-art-view.ts', 'utf8');
    expect(src).toMatch(/import \{budgetPoints\} from '\.\.\/habitat-budget'; \/\/ ==== LIVEOPS ====/);
    expect(src).toContain('points=budgetPoints(habitatPatch(input).slice(0,this.cap),input.quality,habitatPlantGeometry)');
  });
});
