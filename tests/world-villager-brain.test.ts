/**
 * WORLD W-C2b — villagers' job decisions run on a behaviour tree (mistreevous, through COMBAT's stateless adapter
 * shared/combat/bt.ts): VILLAGER_TREE in shared/villages/brain.ts. The port is bit-identical to the hand-written
 * decision chain it replaced: the digest below was recorded on main before the port (same seeds, same ticks), so
 * rooms, replays and saves are unchanged. New behaviour is added as branches of the tree.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { VILLAGER_TREE, jobBrain } from '../shared/villages/brain.ts';
import { JOB_LEAVES } from '../shared/villages/sim.ts';

function digest(seed: number, V: 1 | 2): string {
  const g = createGame({ seed, mapId: 'moontrail', worldV: V } as never);
  const st = g.state;
  const h = createHash('sha256');
  for (const tod of [0.42, 0.2, 0.84]) {
    for (const v of st.villages) {
      st.timeOfDay = tod;
      st.player.position.x = v.center.x + 3;
      st.player.position.z = v.center.z + 3;
      st.player.position.y = g.heightAt(st.player.position.x, st.player.position.z) + 1;
      for (let i = 0; i < 300; i++) {
        g.tick(0.1);
        if (i % 50 === 49)
          for (const n of st.npcs) h.update(`${n.id}|${n.profession}|${n.taskKind}|${n.taskTargetId}|${n.anim}|${n.x.toFixed(4)}|${n.z.toFixed(4)}|${n.tx.toFixed(4)}|${n.tz.toFixed(4)};`);
      }
    }
  }
  for (const v of st.villages) h.update(JSON.stringify({ s: v.stock, p: v.project, b: v.buildings.length }));
  return h.digest('hex').slice(0, 24);
}

const GOLDEN: Record<string, string> = {
  'v1 s42': '132dbcfb95e3c4ba920129a5',
  'v2 s7': 'fe67baecce9f4e356f4160b1',
};

describe('W-C2b villager decisions on a behaviour tree', () => {
  it.each([
    [42, 1],
    [7, 2],
  ] as const)('seed %i v%i: bit-identical to the hand-written chain (digest recorded before the port)', (seed, V) => {
    const d = digest(seed, V);
    console.log(`[W-C2b] v${V} s${seed} ${d}`);
    expect(d).toBe(GOLDEN[`v${V} s${seed}`]);
  }, 120_000);

  it('every leaf is a branch of the tree, in the order of the old chain; no leaf ever stays RUNNING', () => {
    const inTree = [...VILLAGER_TREE.matchAll(/action \[(\w+)\]/g)].map((m) => m[1]);
    expect(inTree).toEqual(Object.keys(JOB_LEAVES));
    expect(inTree.at(-1), 'idle catches everyone').toBe('Idle');
    digest(42, 1);
    expect(jobBrain().steps).toBeGreaterThan(100);
    expect(jobBrain().leaks).toBe(0);
  }, 120_000);
});
