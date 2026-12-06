/**
 * WORLD W-C1 — tree felling (shared/world/logs.ts): a felled tree falls away from the cutter, lands as a log, rolls down a
 * slope, rests on flat ground, floats on the lake, is pushed by a walker, and is picked up for wood. Deterministic.
 * Also the live game: chopping a tree to 0 hp leaves a log; 'action' next to it gives wood; it survives save/load.
 */
import { describe, expect, it } from 'vitest';
import { createHeightContext, type HeightContext } from '../shared/terrain.ts';
import { fellTree, logDistance, logToPick, stepLogs, type FelledLog, type LogEnv } from '../shared/world/logs.ts';

/** A synthetic context: ground from `h`, a lake at `lake` (centre, radius, water level). */
function ctxOf(h: (x: number, z: number) => number, lake = { x: 9999, z: 9999, r: 1, level: -99 }): HeightContext {
  const real = createHeightContext(42, 'moontrail', 1);
  return { ...real, heightAt: h, lake: { ...real.lake, x: lake.x, z: lake.z }, lakeRadius: lake.r, waterLevel: lake.level, world2: undefined } as unknown as HeightContext;
}
const run = (logs: FelledLog[], env: LogEnv, sec: number, dt = 0.05) => {
  for (let t = 0; t < sec; t += dt) stepLogs(logs, dt, env);
};
const tree = (x: number, z: number, y = 0) => ({ id: 'r12', x, y, z });

describe('W-C1 felled logs', () => {
  it('falls away from the cutter and lands as a resting log on flat ground', () => {
    const env: LogEnv = { ctx: ctxOf(() => 0), walkers: [] };
    const logs: FelledLog[] = [];
    const l = fellTree(logs, 'L1', tree(0, 0), -2, 0); // cutter west → falls east (+x)
    expect(l.phase).toBe('fall');
    run(logs, env, 0.4);
    expect(l.phase, 'still falling after 0.4 s').toBe('fall');
    run(logs, env, 4);
    expect(l.phase).toBe('rest');
    expect(l.x, 'centre east of the stump').toBeGreaterThan(l.len / 2);
    expect(Math.abs(l.z)).toBeLessThan(1);
    expect(l.y).toBeCloseTo(l.r, 5);
  });

  it('rolls down a slope across its axis and stops on the flat below', () => {
    // a hill falling to +z, flat beyond z = 20
    const h = (_x: number, z: number) => (z < 20 ? (20 - z) * 0.35 : 0);
    const env: LogEnv = { ctx: ctxOf(h), walkers: [] };
    const logs: FelledLog[] = [];
    const l = fellTree(logs, 'L1', tree(0, 5, h(0, 5)), -2, 5); // axis along x, the slope across it
    run(logs, env, 20);
    expect(l.z, 'rolled downhill').toBeGreaterThan(18);
    expect(l.phase).toBe('rest');
    expect(l.y, 'never inside the ground').toBeGreaterThanOrEqual(h(l.x, l.z) + l.r - 1e-6);
  });

  it('floats on the lake', () => {
    const env: LogEnv = { ctx: ctxOf(() => -3, { x: 0, z: 0, r: 50, level: 0 }), walkers: [] };
    const logs: FelledLog[] = [];
    const l = fellTree(logs, 'L1', tree(0, 0, -3), 0, -2);
    run(logs, env, 5);
    expect(l.phase).toBe('float');
    expect(l.y, 'at the surface, not on the lake bed').toBeGreaterThan(-0.3);
  });

  it('a walker pushes it across its axis and is kept out of it', () => {
    const env: LogEnv = { ctx: ctxOf(() => 0), walkers: [] };
    const logs: FelledLog[] = [];
    const l = fellTree(logs, 'L1', tree(0, 0), -2, 0);
    run(logs, env, 5);
    expect(l.phase).toBe('rest');
    const z0 = l.z;
    const w = { position: { x: l.x, y: 1, z: l.z - 2 }, velocity: { x: 0, z: 3 } };
    env.walkers.push(w);
    for (let t = 0; t < 2; t += 0.05) {
      w.position.z += w.velocity.z * 0.05;
      stepLogs(logs, 0.05, env);
      expect(logDistance(l, w.position.x, w.position.z).d, 'never inside the log').toBeGreaterThan(l.r + 0.44);
    }
    expect(l.z - z0, 'pushed forward').toBeGreaterThan(2);
  });

  it('is deterministic and picked up only when lying within reach', () => {
    const h = (x: number, z: number) => Math.sin(x * 0.1) * 2 + Math.cos(z * 0.13) * 1.5;
    const sim = () => {
      const env: LogEnv = { ctx: ctxOf(h), walkers: [] };
      const logs: FelledLog[] = [];
      fellTree(logs, 'a', tree(3, 4, h(3, 4)), 0, 0);
      fellTree(logs, 'b', tree(-6, 2, h(-6, 2)), -6, 5);
      run(logs, env, 8);
      return JSON.stringify(logs);
    };
    expect(sim()).toBe(sim());
    const logs: FelledLog[] = [];
    fellTree(logs, 'a', tree(0, 0), -2, 0);
    expect(logToPick(logs, 0, 0), 'not while falling').toBeNull();
    run(logs, { ctx: ctxOf(() => 0), walkers: [] }, 5);
    expect(logToPick(logs, logs[0]!.x, logs[0]!.z + 1)).toBe(logs[0]);
    expect(logToPick(logs, logs[0]!.x, logs[0]!.z + 5)).toBeNull();
  });

  it('beyond the cap the oldest log becomes a pile (wood never lost)', () => {
    const logs: FelledLog[] = [];
    const piles: FelledLog[] = [];
    for (let i = 0; i < 34; i++) fellTree(logs, `L${i}`, tree(i * 10, 0), i * 10 - 2, 0);
    stepLogs(logs, 0.05, { ctx: ctxOf(() => 0), walkers: [] }, (l) => piles.push(l));
    expect(logs.length).toBe(32);
    expect(piles.map((l) => l.id)).toEqual(['L0', 'L1']);
  });
});

describe('W-C1 in the live game', () => {
  it('a chopped tree leaves a log that falls away from the cutter; action picks it up for wood; it is saved', async () => {
    const { createGame } = await import('../shared/index.ts');
    const { itemQty } = await import('../shared/inventory.ts');
    const { serializeState, applySaveBlob, decodeSaveCode } = await import('../shared/save.ts');
    const g = createGame({ seed: 11, mapId: 'moontrail' } as never);
    const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
    g.state.player.position.x = tree.x - 1;
    g.state.player.position.z = tree.z;
    g.state.hotbar = ['axe', null, null, null, null, null];
    g.state.hotbarIndex = 0;
    for (let i = 0; i < 600 && tree.hp > 0; i++) {
      g.command({ type: 'action' });
      g.tick(0.05);
    }
    expect(tree.hp).toBe(0);
    expect(g.state.logs?.length, 'one log').toBe(1);
    const l = g.state.logs![0]!;
    for (let i = 0; i < 100; i++) g.tick(0.05);
    expect(l.phase).not.toBe('fall');
    expect(l.x - tree.x, 'fell east, away from the cutter in the west').toBeGreaterThan(1.5);
    // saved and loaded back
    const blob = JSON.parse(decodeSaveCode(serializeState(g.state)));
    expect(blob.state.logs).toHaveLength(1);
    const g2 = createGame({ seed: 11, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, blob);
    expect(g2.state.logs?.[0]?.id).toBe(l.id);
    // pick it up
    const w0 = itemQty(g.state.inventory, 'wood');
    g.state.player.position.x = l.x;
    g.state.player.position.z = l.z - 1.2;
    g.command({ type: 'action' });
    expect(g.state.logs?.length ?? 0).toBe(0);
    expect(itemQty(g.state.inventory, 'wood') - w0).toBe(l.qty);
  });
});
