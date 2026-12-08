import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { FORD_MAX, RIVER_CURRENT, RIVER_FORD_SHARE, applyWater2, bridgeDeckAt, riverFlow, waterAt } from '../shared/world/water.ts';

/** W36 (S-521ec22): a gentle current carries v2 river swimmers downstream; fords, the lake and the bank are unchanged. */
const SWIM = 1.3;
const walker = (x: number, y: number, z: number) => ({
  position: { x, y, z },
  velocity: { x: 0, y: 0, z: 0 },
  grounded: false,
  crouching: false,
  mounted: false,
  swimming: false,
  inWater: false,
});

describe('W36 river current', () => {
  for (const seed of [7, 20260412, 99991]) {
    it(`seed ${seed}: someone standing in a ford mid-river is leaned on downstream, gently; the lake and shallows are still`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const w = c.world2!;
      let tested = 0;
      for (const r of w.rivers) {
        const spot = r.pts.slice(3, -3).find((p) => {
          const h = waterAt(c, p.x, p.z, SWIM);
          return Math.hypot(p.x - c.lake.x, p.z - c.lake.z) > c.lakeRadius + 30 && !bridgeDeckAt(c, p.x, p.z) && h.kind === 'ford' && h.source === 'river';
        });
        if (!spot) continue;
        const f = riverFlow(r, spot.x, spot.z);
        const depth = waterAt(c, spot.x, spot.z, SWIM).depth;
        const p = walker(spot.x, c.heightAt(spot.x, spot.z) + 1, spot.z);
        p.grounded = true;
        const x0 = p.position.x;
        const z0 = p.position.z;
        applyWater2(p, { hp: 100, breath: 20 }, c, 1, { swimDepth: SWIM }, false); // one 1 s step
        const along = (p.position.x - x0) * f.ux + (p.position.z - z0) * f.uz;
        const across = Math.abs(-(p.position.x - x0) * f.uz + (p.position.z - z0) * f.ux);
        expect(along).toBeGreaterThan(0); // downstream
        expect(along).toBeLessThanOrEqual(RIVER_CURRENT * RIVER_FORD_SHARE * (depth / FORD_MAX) + 1e-9); // gentle
        expect(across).toBeLessThan(1e-9);
        tested++;
      }
      expect(tested).toBe(w.rivers.length);
      // the lake is still water; a dry bank does not move
      for (const [x, z] of [[c.lake.x, c.lake.z], [c.camp.x, c.camp.z]] as const) {
        const lp = walker(x, c.heightAt(x, z) + 1, z);
        lp.grounded = true;
        applyWater2(lp, { hp: 100, breath: 20 }, c, 1, { swimDepth: SWIM }, false);
        expect([lp.position.x, lp.position.z]).toEqual([x, z]);
      }
    });
  }
  it('a swimmer (deep river water, if a river ever gets that deep) drifts with the full current', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    const r = c.world2!.rivers[0]!;
    const sp = r.pts[Math.floor(r.pts.length / 2)]!;
    const deepRules = { swimDepth: 0.2 }; // pretend: swim from 0.2 m, so this channel counts as deep
    const p = walker(sp.x, sp.surface, sp.z);
    const f = riverFlow(r, sp.x, sp.z);
    applyWater2(p, { hp: 100, breath: 20 }, c, 1, deepRules, false);
    expect(p.swimming).toBe(true);
    const along = (p.position.x - sp.x) * f.ux + (p.position.z - sp.z) * f.uz;
    expect(along).toBeGreaterThan(RIVER_CURRENT * 0.4 - 1e-9);
    expect(along).toBeLessThanOrEqual(RIVER_CURRENT + 1e-9);
  });
  it('flow follows the course (source → outlet)', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    const r = c.world2!.rivers[0]!;
    const a = r.pts[5]!;
    const b = r.pts[6]!;
    const f = riverFlow(r, (a.x + b.x) / 2, (a.z + b.z) / 2);
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    expect(f.ux).toBeCloseTo((b.x - a.x) / l, 9);
    expect(f.uz).toBeCloseTo((b.z - a.z) / l, 9);
  });
});

import { fellTree, stepLogs, type FelledLog } from '../shared/world/logs.ts';

describe('W37 logs ride the river current', () => {
  it('a log dropped mid-river drifts downstream at about the current; a lake log only settles', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    let tested = 0;
    for (const r of c.world2!.rivers) {
      const sp = r.pts.slice(5, -5).find((p) => Math.hypot(p.x - c.lake.x, p.z - c.lake.z) > c.lakeRadius + 60 && !bridgeDeckAt(c, p.x, p.z) && waterAt(c, p.x, p.z, SWIM).depth > 0.6);
      if (!sp) continue;
      const logs: FelledLog[] = [];
      const l = fellTree(logs, 'lgR', { id: 'tR', x: sp.x, y: c.heightAt(sp.x, sp.z), z: sp.z }, sp.x - 1, sp.z);
      // lay it straight into the water (skip the fall): along the river, floating
      const f = riverFlow(r, sp.x, sp.z);
      Object.assign(l, { phase: 'float', tilt: Math.PI / 2, yaw: Math.atan2(f.ux, f.uz), w: 0, x: sp.x, z: sp.z, y: sp.surface });
      let moved = 0;
      for (let t = 0; t < 6; t += 0.05) {
        const x0 = l.x;
        const z0 = l.z;
        stepLogs(logs, 0.05, { ctx: c, walkers: [] });
        if (l.phase !== 'float') break;
        moved += (l.x - x0) * f.ux + (l.z - z0) * f.uz;
      }
      expect(moved).toBeGreaterThan(0.8); // ~6 s at 0.2–0.5 m/s, after spinning up
      tested++;
    }
    expect(tested).toBeGreaterThan(0);
  });
});
