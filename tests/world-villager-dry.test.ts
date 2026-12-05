/**
 * T-36 — villagers keep dry feet in world v2: after minutes of village life no villager stands in lake or river water
 * deeper than a splash (they walk along the shore instead), the sim still works (villagers still walk and gather),
 * and world v1 has no check (old behaviour untouched).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { SHALLOW_MAX, waterAt } from '../shared/world/water.ts';
import { villagerWet, DETOUR_YAWS } from '../shared/world/npc-water.ts';

const SEED = 42;

describe.each([1, 2] as const)('villagers keep dry feet (world v%i)', (V) => {
  it('villagerWet: true in the lake, false at every village centre', () => {
    const c = createHeightContext(SEED, 'moontrail', V);
    const wet = villagerWet(c);
    expect(wet(c.lake.x, c.lake.z)).toBe(true);
    const g = createGame({ seed: SEED, worldV: V });
    for (const v of g.state.villages) expect(wet(v.center.x, v.center.z), v.id).toBe(false);
    expect(DETOUR_YAWS[0]).toBe(0);
  });

  it('after 6 sim minutes nobody stands in deep water (those who spawned wet walk out), villagers still walk and work', () => {
    const g = createGame({ seed: SEED, worldV: V });
    const c = createHeightContext(SEED, 'moontrail', V);
    const deep = (x: number, z: number) => waterAt(c, x, z, 1.3).depth > SHALLOW_MAX;
    const startDry = new Set(g.state.npcs.filter((n) => !deep(n.x, n.z)).map((n) => n.id));
    expect(startDry.size).toBeGreaterThan(5); // v1 seed 42: two Lakeside villagers spawn in the lake
    let walkSeen = 0;
    let workSeen = 0;
    let wetSeen = 0;
    const t0 = performance.now();
    for (let i = 0; i < 6 * 60 * 10; i++) {
      // keep the player in each village in turn so their villagers are simulated near
      if (i % 600 === 0) {
        const v = g.state.villages[(i / 600) % g.state.villages.length]!;
        g.state.player.position.x = v.center.x + 6;
        g.state.player.position.z = v.center.z + 6;
      }
      g.tick(0.1);
      for (const n of g.state.npcs) {
        if (n.anim === 'walk') walkSeen++;
        if (n.anim === 'work') workSeen++;
        if (n.hiredT <= 0 && deep(n.x, n.z) && (startDry.has(n.id) || i > 900)) wetSeen++;
      }
    }
    const ms = performance.now() - t0;
    expect(wetSeen).toBe(0);
    expect(walkSeen).toBeGreaterThan(100);
    expect(workSeen).toBeGreaterThan(10);
    expect(ms).toBeLessThan(60_000);
  }, 120_000);
});
