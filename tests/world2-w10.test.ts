import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { WORLD2_PLAY_HALF } from '../shared/world/model.ts';
import { ANIMAL_WALL, keepAnimalInPlay } from '../shared/world/step-v2.ts';
import { soakWorld } from '../scripts/soak-world-core.ts';

/** T-36 W10: regressions for what the world soak found, plus a short soak gate (the long one: scripts/soak-world.mjs). */
describe('world2 W10 — soak findings', () => {
  it('nothing spawns beyond the play wall (was ~170 nodes and ~30 animals per world out of reach)', () => {
    for (const seed of [7, 1]) {
      const g = createGame({ seed, worldV: 2 } as never);
      for (const e of [...g.state.resources, ...g.state.animals]) {
        expect(Math.abs(e.x), e.id).toBeLessThanOrEqual(WORLD2_PLAY_HALF);
        expect(Math.abs(e.z), e.id).toBeLessThanOrEqual(WORLD2_PLAY_HALF);
      }
    }
  });

  it('a v2 animal walking out turns back at the wall; v1 animals are not touched', () => {
    const a = { x: ANIMAL_WALL + 4, z: 120, yaw: Math.PI / 2 };
    keepAnimalInPlay(a, 2);
    expect(a.x).toBe(ANIMAL_WALL);
    expect(Math.sin(a.yaw)).toBeLessThan(0); // heading back (west)
    const b = { x: 900, z: 0, yaw: 1 };
    keepAnimalInPlay(b, 1);
    expect(b).toEqual({ x: 900, z: 0, yaw: 1 });
    const g = createGame({ seed: 7, worldV: 2 } as never);
    const an = g.state.animals.find((x) => x.anim !== 'fly')!;
    an.x = ANIMAL_WALL - 0.5;
    an.yaw = Math.PI / 2;
    for (let i = 0; i < 60; i++) g.step();
    expect(Math.abs(an.x)).toBeLessThanOrEqual(ANIMAL_WALL);
  });

  it('a v2 step does not re-ground every resource node (perf: was ~2260 heightAt calls per 3-player step)', () => {
    const ctx = createHeightContext(4243, 'moontrail', 2);
    const orig = ctx.heightAt;
    let n = 0;
    (ctx as { heightAt: typeof orig }).heightAt = (x, z) => (n++, orig(x, z));
    try {
      const g = createGame({ seed: 4243, worldV: 2 } as never);
      g.addPlayer('p2', { profile: 'adult', char: 'hero' });
      g.addPlayer('p3', { profile: 'child', char: 'jacqueline' });
      for (let i = 0; i < 20; i++) g.step();
      n = 0;
      for (let i = 0; i < 20; i++) g.step();
      expect(n / 20).toBeLessThan(g.state.resources.length * 0.5);
      for (const r of g.state.resources) expect(r.y).toBeCloseTo(orig(r.x, r.z), 6); // still on the ground
    } finally {
      (ctx as { heightAt: typeof orig }).heightAt = orig;
    }
  });

  it('short soak gate: 3 players walk trails for 90 simulated seconds, no invariant broken', async () => {
    const r = await soakWorld({ seed: 20260412, seconds: 90, yieldEvery: 100 });
    expect(r.violations).toEqual({});
    expect(Math.min(...Object.values(r.metrics.walked))).toBeGreaterThan(150);
    expect(r.metrics.stuck).toBe(0);
  }, 120_000);
});
