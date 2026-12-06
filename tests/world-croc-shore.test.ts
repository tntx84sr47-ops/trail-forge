/**
 * WORLD — crocodile beds on the real shoreline (owner request via LEAD, 2026-12-06). In v1 and v2, every croc /
 * alligator is born on the bank right at the water (ground at most ~1.5 m above the water level) instead of on the old
 * r = 94 ring 5–9 m up; while lounging it stays on that band of bank without ever jumping (no teleports).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { BED_BAND, shoreR } from '../shared/world/croc-shore.ts';

const CASES: { seed: number; worldV: 1 | 2; mapId?: string }[] = [
  { seed: 7, worldV: 1 },
  { seed: 42, worldV: 1 },
  { seed: 7, worldV: 2 },
  { seed: 11, worldV: 1, mapId: 'florida' },
];

describe('crocodile beds on the real bank', () => {
  for (const c of CASES) {
    it(`seed ${c.seed} v${c.worldV}${c.mapId ? ' ' + c.mapId : ''}: born at the water, stay on the bank, never jump`, () => {
      const g = createGame({ seed: c.seed, worldV: c.worldV, ...(c.mapId ? { mapId: c.mapId } : {}) } as never);
      const ctx = createHeightContext(c.seed, (c.mapId ?? 'moontrail') as never, c.worldV);
      const env = { lake: g.state.lake, lakeRadius: ctx.lakeRadius, waterLevel: ctx.waterLevel, heightAt: ctx.heightAt };
      const crocs = g.state.animals.filter((a) => a.kind === 'crocodile' || a.kind === 'alligator');
      expect(crocs.length).toBeGreaterThan(0);
      for (const a of crocs) {
        const up = ctx.heightAt(a.x, a.z) - ctx.waterLevel;
        expect(up, `${a.id} above the water`).toBeGreaterThan(-0.3);
        expect(up, `${a.id} at most ~1.5 m above the water`).toBeLessThan(1.5);
      }
      // far from everyone: they lounge; 60 s
      g.state.player.position.x = g.state.lake.x + 600;
      g.state.player.position.z = g.state.lake.z + 600;
      const last = new Map(crocs.map((a) => [a.id, { x: a.x, z: a.z }]));
      let maxStep = 0;
      for (let i = 0; i < 600; i++) {
        g.tick(0.1);
        for (const a of crocs) {
          const p = last.get(a.id)!;
          maxStep = Math.max(maxStep, Math.hypot(a.x - p.x, a.z - p.z));
          last.set(a.id, { x: a.x, z: a.z });
        }
      }
      expect(maxStep, 'no jumps (lounging pace)').toBeLessThan(0.5);
      for (const a of crocs) {
        const r = Math.hypot(a.x - env.lake.x, a.z - env.lake.z) - shoreR(env, Math.atan2(a.z - env.lake.z, a.x - env.lake.x));
        expect(r, `${a.id} on its band of bank`).toBeGreaterThanOrEqual(BED_BAND.inner - 0.6);
        expect(r).toBeLessThanOrEqual(BED_BAND.outer + 0.6);
      }
    });
  }
});
