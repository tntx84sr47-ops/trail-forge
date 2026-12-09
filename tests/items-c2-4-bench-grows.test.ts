/** ITEMS C2-4 — the workbench grows: attachments beside a working bench + camp comfort speed the craft queue; capped; pure. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { benchGrows, benchGrowsMul, GROWS_CAP } from '../shared/bench-grows.ts';
import type { PlacedBuild } from '../shared/types.ts';

let n = 0;
const put = (g: ReturnType<typeof createGame>, id: string, dx: number, dz = 0, extra: Partial<PlacedBuild> = {}): void => {
  const p = g.state.player.position;
  g.state.builds.push({ uid: 'b' + n++, id, mat: 'wood', x: p.x + dx, y: p.y, z: p.z + dz, rot: 0, ...extra } as PlacedBuild);
};

describe('C2-4 bench grows', () => {
  it('no bench: attachments and comfort give nothing', () => {
    const g = createGame({ seed: 1 });
    g.state.builds.length = 0;
    put(g, 'vice', 1);
    put(g, 'campfire', 1);
    expect(benchGrows(g.state).bonus).toBe(0);
    expect(benchGrowsMul(g.state)).toBe(1);
  });
  it('attachments count once per kind and only near the bench', () => {
    const g = createGame({ seed: 1 });
    g.state.builds.length = 0;
    put(g, 'workbench', 2);
    put(g, 'vice', 3);
    put(g, 'vice', 3.5); // a second vice adds nothing
    put(g, 'grindstone', 2, 2);
    put(g, 'tanning_rack', 8); // 6 m from the bench: too far
    const r = benchGrows(g.state);
    expect(r.attach.sort()).toEqual(['grindstone', 'vice']);
    expect(r.bonus).toBeCloseTo(0.1, 5);
    expect(benchGrowsMul(g.state)).toBeCloseTo(1.1, 5);
  });
  it('a broken bench does not count; comfort adds a little and the total is capped', () => {
    const g = createGame({ seed: 1 });
    g.state.builds.length = 0;
    put(g, 'workbench', 2, 0, { sdur: 0 } as Partial<PlacedBuild>);
    put(g, 'vice', 2);
    expect(benchGrows(g.state).bonus).toBe(0);
    g.state.builds.length = 0;
    put(g, 'workbench', 2);
    put(g, 'vice', 2);
    put(g, 'campfire', 3);
    put(g, 'roof', 0, 0, { y: g.state.player.position.y + 3 });
    const r = benchGrows(g.state);
    expect(r.comfort.sort()).toEqual(['fire', 'roof']);
    expect(r.bonus).toBeCloseTo(0.11, 5);
    expect(r.bonus).toBeLessThanOrEqual(GROWS_CAP);
  });
  it('an attachment only helps the recipe categories it fits', () => {
    const g = createGame({ seed: 1 });
    g.state.builds.length = 0;
    put(g, 'workbench', 2);
    put(g, 'grindstone', 2);
    put(g, 'tanning_rack', 3);
    expect(benchGrows(g.state, g.state.activeId, 'weapons').attach).toEqual(['grindstone']);
    expect(benchGrows(g.state, g.state.activeId, 'clothes').attach).toEqual(['tanning_rack']);
    expect(benchGrows(g.state, g.state.activeId, 'food').bonus).toBe(0);
    expect(benchGrowsMul(g.state, g.state.activeId, 'tools')).toBeCloseTo(1.05, 5);
  });
  it('the craft queue advances faster with attachments (same recipe, same ticks)', () => {
    const run = (withAttach: boolean): number => {
      const g = createGame({ seed: 1 });
      g.state.builds.length = 0;
      put(g, 'workbench', 2);
      if (withAttach) {
        put(g, 'vice', 2);
        put(g, 'grindstone', 2, 1);
        put(g, 'tanning_rack', 3);
      }
      g.state.craftQueue.push({ recipeId: 'craft_plank', qty: 1, progress: 0, duration: 100 } as never);
      for (let i = 0; i < 400; i++) g.tick(0.05);
      return g.state.craftQueue[0]?.progress ?? 100;
    };
    expect(run(true)).toBeGreaterThan(run(false) * 1.04);
  });
});
