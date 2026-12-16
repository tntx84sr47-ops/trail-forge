/**
 * WORLD W-C2b — villagers' job decisions run on a behaviour tree (mistreevous, through COMBAT's stateless adapter
 * shared/combat/bt.ts): VILLAGER_TREE in shared/villages/brain.ts. The port (#247) was bit-identical to the
 * hand-written chain it replaced: its digests were recorded on main before the port (v1 s42 132dbcfb95e3c4ba920129a5,
 * v2 s7 fe67baecce9f4e356f4160b1). New behaviour is added as branches, and each branch that changes behaviour
 * re-records the digests in its own PR: W-C2c 'Rest' (idle villagers sit down for a while).
 */
import { LEGACY_SKY_CLOCK } from '../shared/world-climate.ts'; // whole days in a few hundred sim seconds: the legacy 4.8-minute sky clock
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { VILLAGER_TREE, jobBrain } from '../shared/villages/brain.ts';
import { JOB_LEAVES, REST, restCentre } from '../shared/villages/sim.ts';
import { villageSolids } from '../shared/world/village-solids.ts';

function digest(seed: number, V: 1 | 2): string {
  const g = createGame({ seed, mapId: 'moontrail', worldV: V, skyClock: LEGACY_SKY_CLOCK } as never);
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
  // LEAD starting capital (2026-12-08): village treasuries open at max(60, 10 × residents) instead of 8-21 coins. v2 s7: the
  // villagers' moves are bit-identical (only the treasury in the stock JSON differs); v1 s42: a funded village now acts on its
  // money (was 9ef208871ec5f21b27dd8a1c / f209ccad81e67bb0ff87dae0 at W-C2c Rest).
  'v1 s42': '1a16e8d8c4abe4cf3a206eb5',
  // WORLD MAP-REAL-26 (2026-12-16): v2 caravans follow the trails, so stock arrives at other times at a land-and-weather pace (-27) (v1 unchanged; was 33661a4c7ad8b3c1e3e7552f, 76cb5f3fc275d6e38a72f020 at -26).
  'v2 s7': '134c9f9da67d17850be3e5b1',
};

describe('W-C2b villager decisions on a behaviour tree', () => {
  it.each([
    [42, 1],
    [7, 2],
  ] as const)('seed %i v%i: the villager digest is unchanged (recorded per behaviour change)', (seed, V) => {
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

  it('W-C2c: idle villagers sit down for a while round the hearth / the middle: dry, outside houses, one per seat, facing in', () => {
    let seatedFrames = 0;
    let checked = 0;
    for (const [seed, V] of [
      [42, 1],
      [7, 2],
    ] as const) {
      const g = createGame({ seed, mapId: 'moontrail', worldV: V, skyClock: LEGACY_SKY_CLOCK } as never);
      const st = g.state;
      for (const v of st.villages) {
        st.timeOfDay = 0.42;
        st.player.position.x = v.center.x + 3;
        st.player.position.z = v.center.z + 3;
        for (let i = 0; i < 600; i++) {
          g.tick(0.1);
          if (i % 20) continue;
          const seated = st.npcs.filter((n) => n.villageId === v.id && n.anim === 'idle' && String(n.taskTargetId ?? '').startsWith(REST) && Math.hypot(n.tx - n.x, n.tz - n.z) < 0.7);
          const seats = new Set(seated.map((n) => n.taskTargetId));
          expect(seats.size, 'one villager per seat').toBe(seated.length);
          const c = restCentre(v);
          for (const n of seated) {
            checked++;
            expect(villageSolids(v).at(n.x, n.z), 'not inside a house').toBeLessThan(0);
            const face = Math.atan2(c.x - n.x, c.z - n.z);
            expect(Math.abs(Math.atan2(Math.sin(n.yaw - face), Math.cos(n.yaw - face))), 'faces the middle').toBeLessThan(0.05);
          }
          seatedFrames += seated.length;
        }
      }
    }
    console.log(`[W-C2c] seated villager samples ${seatedFrames}`);
    expect(seatedFrames, 'some villagers do sit by day').toBeGreaterThan(20);
    expect(checked).toBe(seatedFrames);
  }, 120_000);
});
