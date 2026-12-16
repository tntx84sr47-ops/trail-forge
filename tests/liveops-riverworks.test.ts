/**
 * GFX-RIVERWORKS R1 (client/src/render/riverworks-model.ts, no three import): one watermill per river where it runs
 * nearest a village, on that village's bank: the house on dry, even ground above the water, off roads, worked ground and
 * keep circles, clear of bridges and the washing places; the frame's +z points over the water; deterministic.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { FORD, MILL, fords, houseParts, mills, riverworksOn } from '../client/src/render/riverworks-model.ts';
import { partAt, washPlaces } from '../client/src/render/woodcraft-model.ts';
import { washEnv } from '../client/src/render/woodcraft-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: washEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-RIVERWORKS', () => {
  it('R1: a watermill on each river by a village, its house on dry even ground, its wheel over the water', () => {
    for (const seed of [1, 42, 777]) {
      const { e, seed: s2 } = env(seed);
      const ws = washPlaces(e, s2);
      const ms = mills(e, s2, ws);
      expect(ms.length).toBeGreaterThanOrEqual(2);
      expect(new Set(ms.map((m) => m.river)).size).toBe(ms.length);
      let bad = 0;
      for (const m of ms) {
        const v = e.villages.find((w) => w.id === m.village)!;
        if (Math.hypot(m.x - v.x, m.z - v.z) > MILL.maxFromVillage + 20) bad++;
        const hs = houseParts().map(([lx, lz]) => partAt(m, lx, lz));
        for (const p of hs) {
          if (e.road(p.x, p.z) || e.height(p.x, p.z) < m.surface + 0.3) bad++;
          if (e.keep.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < k.r + 2)) bad++;
        }
        if (Math.abs(m.ground - Math.min(...hs.map((p) => e.height(p.x, p.z)))) > 1e-6) bad++;
        if (e.bridges.some((b) => Math.hypot(b.x - m.x, b.z - m.z) < MILL.bridgeClear)) bad++;
        if (ws.some((w) => Math.hypot(w.x - m.x, w.z - m.z) < MILL.washClear)) bad++;
        // the wheel stands out toward the river's middle: lower ground (the water) than the house
        const w = partAt(m, MILL.wheel.x, MILL.wheel.z);
        if (e.height(w.x, w.z) >= m.ground) bad++;
        if (m.flow !== 1 && m.flow !== -1) bad++;
      }
      expect(bad).toBe(0);
      expect(JSON.stringify(mills(e, s2, ws))).toBe(JSON.stringify(ms));
    }
  });

  it('the wheel turns with the flow: the frame\'s +x runs downstream when flow is +1', () => {
    const { e, seed } = env(1);
    for (const m of mills(e, seed)) {
      const r = e.rivers.find((q) => q.id === m.river)!;
      // nearest river sample and the next one downstream (pts run with the flow: the surface falls)
      let bi = 0, bd = Infinity;
      r.pts.forEach((p, i) => { const d = Math.hypot(p.x - m.x, p.z - m.z); if (d < bd && i < r.pts.length - 1) { bd = d; bi = i; } });
      const a = r.pts[bi]!, b = r.pts[bi + 1]!;
      const ax = Math.cos(m.yaw), az = -Math.sin(m.yaw);
      expect(Math.sign((b.x - a.x) * ax + (b.z - a.z) * az)).toBe(m.flow);
    }
  });

  it('R2: stepping-stone fords across the narrow rivers near the villages, clear of bridges, mills and washing places', () => {
    for (const seed of [1, 42, 777]) {
      const { e, seed: s2 } = env(seed);
      const ws = washPlaces(e, s2), ms = mills(e, s2, ws);
      const fs = fords(e, s2, [...ws, ...ms]);
      expect(fs.length).toBeGreaterThanOrEqual(2);
      let bad = 0;
      for (const f of fs) {
        const r = e.rivers.find((q) => q.id === f.river)!;
        if (r.width > FORD.maxWidth) bad++;
        if (e.bridges.some((b) => Math.hypot(b.x - f.x, b.z - f.z) < FORD.bridgeClear)) bad++;
        if ([...ws, ...ms].some((o) => Math.hypot(o.x - f.x, o.z - f.z) < FORD.siteClear)) bad++;
        if (fs.some((o) => o !== f && Math.hypot(o.x - f.x, o.z - f.z) < FORD.gap)) bad++;
        // the stones span the river from edge to edge, about a stride apart
        const d = f.stones.map((s) => (s.x - f.x) * Math.sin(f.yaw) + (s.z - f.z) * Math.cos(f.yaw));
        if (Math.min(...d) > -f.width / 2 + 0.01 || Math.max(...d) < f.width / 2 - 0.01) bad++;
        for (let k = 1; k < f.stones.length; k++) {
          const g = Math.hypot(f.stones[k]!.x - f.stones[k - 1]!.x, f.stones[k]!.z - f.stones[k - 1]!.z);
          if (g < 0.5 || g > 1.3) bad++;
        }
        // both banks low: a step down and up
        for (const sgn of [-1, 1]) {
          const p = partAt(f, 0, sgn * (f.width / 2 + 1));
          const bank = e.height(p.x, p.z) - f.surface;
          if (bank < 0.15 || bank > FORD.bankMax) bad++;
        }
      }
      expect(bad).toBe(0);
    }
  });

  it('?riverworks=0 turns it off', () => {
    expect(riverworksOn('')).toBe(true);
    expect(riverworksOn('?riverworks=0')).toBe(false);
  });
});
