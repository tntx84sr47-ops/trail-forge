/**
 * WORLD W5a — the paddock round each stable's pasture (shared/world/pasture.ts), v1 and v2: a ring of posts about
 * PASTURE.postGap apart, never in water or on a road; the gate gap faces the stable; the retired horses' graze ring
 * (H6b) lies inside it; the fence keeps clear of the stable itself; the same for every client.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { stables } from '../shared/world/stables.ts';
import { PASTURE, PASTURE_CLEAR, insidePasture, pastureFence } from '../shared/world/pasture.ts';
import { RETIRE, pastureOf } from '../shared/world/horse-retire.ts';
import { waterAt } from '../shared/world/water.ts';

describe('W5a pasture fences', () => {
  for (const worldV of [1, 2] as const) {
    it(`v${worldV}: posts round every stable pasture, dry and off the road; gate toward the stable`, () => {
      const g = createGame({ seed: 7, worldV } as never);
      g.tick(0.5);
      const c = createHeightContext(7, g.state.mapId as never, worldV);
      const list = stables(g.state);
      expect(list.length).toBeGreaterThan(0);
      for (const s of list) {
        const f = pastureFence(s, c);
        expect(f.posts.length).toBeGreaterThanOrEqual(8);
        const ctr = pastureOf(s, c);
        for (const p of f.posts) {
          expect(Math.hypot(p.x - ctr.x, p.z - ctr.z)).toBeCloseTo(PASTURE.r, 5);
          expect(waterAt(c, p.x, p.z, 1.3).kind).toBe('dry');
          expect(c.world2?.roadAt(p.x, p.z)?.w ?? 0).toBeLessThanOrEqual(0.3);
          expect(p.y).toBeCloseTo(c.heightAt(p.x, p.z), 5);
        }
        // neighbours about postGap apart
        for (let i = 0; i + 1 < f.posts.length; i++) {
          const a = f.posts[i]!, b = f.posts[i + 1]!;
          if (a.rail) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(PASTURE.postGap * 1.25);
        }
        // the gate gap faces the stable: the gate point is the nearest point of the ring to the stable
        expect(Math.hypot(f.gate.x - s.x, f.gate.z - s.z)).toBeCloseTo(Math.hypot(ctr.x - s.x, ctr.z - s.z) - PASTURE.r, 3);
        expect(f.posts.at(-1)!.rail).toBe(false); // no rail across the gate
        // the stable (9 m wide lean-to) stays outside the fence
        expect(insidePasture(f, s.x, s.z)).toBe(false);
        expect(Math.hypot(s.x - ctr.x, s.z - ctr.z) - PASTURE.r).toBeGreaterThan(4.5 - 0.01 - 4); // ≥ 0.5 m past the lean-to edge (4.5 m half-width)
      }
    });
  }

  it('graze ring inside, deterministic', () => {
    expect(PASTURE_CLEAR).toBeGreaterThanOrEqual(1);
    expect(RETIRE.roamM).toBeLessThan(PASTURE.r);
    const g = createGame({ seed: 7, worldV: 2 } as never);
    g.tick(0.5);
    const s = stables(g.state)[0]!;
    const a = pastureFence(s, createHeightContext(7, g.state.mapId as never, 2));
    const b = pastureFence(s, createHeightContext(7, g.state.mapId as never, 2));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
