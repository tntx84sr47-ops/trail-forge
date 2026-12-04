import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { FORD_MAX, SHALLOW_MAX, bridgeDeckAt, classifyDepth, walkGroundAt, waterAt } from '../shared/world/water.ts';

/** T-36 W5: water of world v2 — depth classes, lake vs river, bridge decks. */
const SWIM = 1.3;

describe('world2 W5 — water classification', () => {
  it('depth classes: dry / shallow / ford / deep', () => {
    expect(classifyDepth(-1, SWIM)).toBe('dry');
    expect(classifyDepth(0.04, SWIM)).toBe('dry');
    expect(classifyDepth(SHALLOW_MAX, SWIM)).toBe('shallow');
    expect(classifyDepth(FORD_MAX, SWIM)).toBe('ford');
    expect(classifyDepth(SWIM, SWIM)).toBe('ford');
    expect(classifyDepth(SWIM + 0.01, SWIM)).toBe('deep');
    expect(classifyDepth(NaN, SWIM)).toBe('dry');
  });

  for (const seed of [7, 20260412, 99991]) {
    it(`seed ${seed}: lake centre is deep lake water, the camp is dry, a river centre is river water`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const mid = waterAt(c, c.lake.x, c.lake.z, SWIM);
      expect(mid).toMatchObject({ kind: 'deep', source: 'lake' });
      expect(mid.surface).toBe(c.waterLevel);
      expect(waterAt(c, c.camp.x, c.camp.z, SWIM).kind).toBe('dry');
      // a river channel point away from bridges and the lake
      const w = c.world2!;
      let found = false;
      for (const r of w.rivers) {
        for (const p of r.pts) {
          if (Math.hypot(p.x - c.lake.x, p.z - c.lake.z) < c.lakeRadius + 20) continue;
          if (bridgeDeckAt(c, p.x, p.z)) continue;
          const hit = waterAt(c, p.x, p.z, SWIM);
          if (hit.source !== 'river') continue;
          expect(hit.depth).toBeGreaterThan(0.05);
          expect(hit.surface).toBeCloseTo(w.riverAt(p.x, p.z)!.surface, 6);
          found = true;
          break;
        }
        if (found) break;
      }
      expect(found).toBe(true);
    });
  }

  it('on a bridge deck: dry and you stand on the deck (the quiet crossing keeps the river under it)', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    for (const b of c.world2!.bridges) {
      expect(waterAt(c, b.x, b.z, SWIM).kind, b.road).toBe('dry');
      expect(walkGroundAt(c, b.x, b.z)).toBeGreaterThanOrEqual(b.y - 1e-9);
    }
    const quiet = c.world2!.bridges.find((b) => b.river === 'quiet')!;
    expect(c.heightAt(quiet.x, quiet.z)).toBeLessThan(quiet.y - 0.5); // riverbed under the deck
    expect(walkGroundAt(c, quiet.x, quiet.z)).toBe(quiet.y);
  });
});

import { createGame } from '../shared/create-game.ts';
import { forwardOf, rightOf } from '../shared/math.ts';

const mulberry = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('world2 W5 — swimming in a v2 game', () => {
  it('Family never drowns: 12 random swim paths (dive, swim, surface) in the lake and rivers', async () => {
    const rnd = mulberry(5150);
    // one game per seed (creating a v2 game is the slow part), each path restarts from full vitals
    const games = new Map<number, ReturnType<typeof createGame>>();
    for (let k = 0; k < 12; k++) {
      await new Promise<void>((r) => setImmediate(r));
      const seed = [7, 20260412, 99991][k % 3]!;
      if (!games.has(seed)) games.set(seed, createGame({ seed, worldV: 2 } as never));
      const g = games.get(seed)!;
      g.state.vitals.hp = g.state.vitals.maxHp ?? 100;
      g.drainEvents();
      const c = createHeightContext(seed, 'moontrail', 2);
      const pl = g.state.player;
      // start in deep water: the lake, or a deep river point
      const deepRiver = c.world2!.rivers.flatMap((r) => r.pts).find((p) => waterAt(c, p.x, p.z, SWIM).kind === 'deep' && waterAt(c, p.x, p.z, SWIM).source === 'river');
      const start = k % 2 || !deepRiver ? { x: c.lake.x + (rnd() - 0.5) * 30, z: c.lake.z + (rnd() - 0.5) * 30 } : deepRiver;
      pl.position.x = start.x;
      pl.position.z = start.z;
      pl.position.y = c.waterLevel;
      let drowned = 0;
      for (let s = 0; s < 600; s++) {
        if (s % 40 === 0) {
          const a = rnd() * Math.PI * 2;
          const f = forwardOf(pl.yaw);
          const r = rightOf(pl.yaw);
          g.command({ type: 'move', x: Math.cos(a) * r.x + Math.sin(a) * r.z, z: Math.cos(a) * f.x + Math.sin(a) * f.z });
          g.command({ type: 'crouch', on: rnd() < 0.7 }); // mostly diving: the air runs out
        }
        g.step();
        if (s % 150 === 149) await new Promise<void>((r) => setImmediate(r));
        for (const e of g.drainEvents()) if (e.type === 'toast' && (e as { key?: string }).key === 'toast.drowned') drowned++;
        expect(Number.isFinite(pl.position.y)).toBe(true);
        expect(pl.position.y).toBeGreaterThan(c.heightAt(pl.position.x, pl.position.z) - 0.7);
      }
      expect(drowned, `path ${k}`).toBe(0);
      expect(g.state.vitals.hp).toBeGreaterThan(0);
    }
  }, 180_000);

  it('Family: when the air runs out under water you climb out on the nearest bank, nothing lost', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    const c = createHeightContext(7, 'moontrail', 2);
    const pl = g.state.player;
    pl.position.x = c.lake.x;
    pl.position.z = c.lake.z;
    pl.position.y = c.waterLevel - 2;
    const qty = (inv: { id: string; qty: number }[]) => inv.reduce<Record<string, number>>((m, r) => ((m[r.id] = (m[r.id] ?? 0) + r.qty), m), {});
    const before = qty(g.state.inventory);
    const hp = g.state.vitals.hp;
    g.command({ type: 'crouch', on: true });
    const keys: string[] = [];
    for (let s = 0; s < 20 * 90 && !keys.includes('toast.bank_rescue'); s++) {
      g.step();
      for (const e of g.drainEvents()) if (e.type === 'toast') keys.push((e as { key: string }).key);
    }
    expect(keys).toContain('toast.bank_rescue');
    expect(keys).not.toContain('toast.drowned');
    expect(waterAt(c, pl.position.x, pl.position.z, SWIM).kind).toBe('dry');
    expect(pl.swimming).toBe(false);
    const after = qty(g.state.inventory);
    for (const [id, n] of Object.entries(before)) expect(after[id] ?? 0, id).toBeGreaterThanOrEqual(n); // nothing lost
    expect(g.state.vitals.hp).toBeGreaterThanOrEqual(hp - 1);
  });

  it('a deep river point makes the player swim at the river surface (not the lake level)', () => {
    for (const seed of [7, 20260412, 99991]) {
      const c = createHeightContext(seed, 'moontrail', 2);
      const pt = c.world2!.rivers.flatMap((r) => r.pts).find((p) => {
        const h = waterAt(c, p.x, p.z, SWIM);
        return h.kind === 'deep' && h.source === 'river' && h.surface > c.waterLevel + 1;
      });
      if (!pt) continue;
      const g = createGame({ seed, worldV: 2 } as never);
      const pl = g.state.player;
      pl.position.x = pt.x;
      pl.position.z = pt.z;
      pl.position.y = waterAt(c, pt.x, pt.z, SWIM).surface;
      for (let s = 0; s < 10; s++) g.step();
      expect(pl.swimming).toBe(true);
      expect(Math.abs(pl.position.y - waterAt(c, pl.position.x, pl.position.z, SWIM).surface)).toBeLessThan(0.8);
      return;
    }
    // no seed has a deep river above the lake level: nothing to check (rivers are fords there)
  });
});
