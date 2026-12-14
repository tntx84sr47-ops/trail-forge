/**
 * WORLD W82 (S-b8fe868, FIN-3 acceptance 08-boat): the ferry waits alongside the pier deck, not through it. For v1 and v2
 * worlds over several seeds: while it waits, its hull rectangle (6.5 × 2.25 m) does not overlap the deck rectangle
 * (2.2 m wide, shore → 1 m past the moor point, render/world2/boats-mesh.ts), it floats, lies parallel to the pier,
 * and boarding still works from the pier (within FERRY.boardM of the moor point).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BERTH, FERRY, FERRY_ID, ferryAt, type Pier } from '../shared/world/docks.ts';

type P = { x: number; z: number };
/** Corners of a rectangle centred at c, half sizes hw (across) × hl (along heading yaw). */
function rect(c: P, yaw: number, hw: number, hl: number): P[] {
  const ax = Math.sin(yaw), az = Math.cos(yaw);
  const px = az, pz = -ax;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => ({ x: c.x + px * hw * s! + ax * hl * t!, z: c.z + pz * hw * s! + az * hl * t! }));
}
/** Separating-axis test for two convex quads. */
function overlap(a: P[], b: P[]): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const p = poly[i]!, q = poly[(i + 1) % 4]!;
      const nx = q.z - p.z, nz = p.x - q.x;
      const pa = a.map((v) => v.x * nx + v.z * nz), pb = b.map((v) => v.x * nx + v.z * nz);
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
  }
  return true;
}
function deck(q: Pier): P[] {
  const dx = q.moor.x - q.shore.x, dz = q.moor.z - q.shore.z;
  const len = Math.hypot(dx, dz) + 2;
  return rect({ x: (q.shore.x + q.moor.x) / 2, z: (q.shore.z + q.moor.z) / 2 }, Math.atan2(dx, dz), 1.1, len / 2);
}

describe('W82 ferry berth beside the pier', () => {
  for (const worldV of [1, 2] as const) {
    for (const seed of [5, 42, 77]) {
      it(`v${worldV} seed ${seed}: the waiting ferry is clear of both decks, afloat and parallel to its pier`, () => {
        const g = createGame({ seed, worldV } as never);
        g.tick(0.5);
        const f = g.state.boats?.find((b) => b.id === FERRY_ID);
        if (!f?.piers) return; // no lake shore for piers in this world
        const pp = f.piers as Pier[];
        for (const q of pp) expect(q.berth, 'every pier has a berth').toBeTruthy();
        let waits = 0;
        for (let t = 0; t < 600; t += 1) {
          const pos = ferryAt(pp, t);
          if (!pos.at) continue;
          waits++;
          const hull = rect(pos, pos.yaw, 1.125, 3.25);
          for (const q of pp) expect(overlap(hull, deck(q)), `t=${t} at ${pos.at}: hull through the ${q.id} deck`).toBe(false);
          const q = pp.find((r) => r.id === pos.at)!;
          expect(g.waterLevel - g.heightAt(pos.x, pos.z), 'afloat').toBeGreaterThan(0.5);
          expect(Math.abs(Math.cos(pos.yaw - Math.atan2(q.moor.x - q.shore.x, q.moor.z - q.shore.z)))).toBeGreaterThan(0.99);
          expect(Math.hypot(pos.x - q.moor.x, pos.z - q.moor.z)).toBeLessThan(FERRY.boardM); // boarding from the pier still reaches it
        }
        expect(waits).toBeGreaterThan(0);
      });
    }
  }
  it('the berth sits beside the deck end (side) unless there is no water there', () => {
    expect(BERTH.side).toBeGreaterThan(1.1 + 1.125);
    expect(BERTH.ahead).toBeGreaterThan(1 + 3.25);
  });
});
