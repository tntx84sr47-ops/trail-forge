/**
 * WORLD W-C2a — villager QA regression set (QA flags: no air-work, no teleports, no walking in place). Each village of
 * four worlds (v1 seeds 1/42, v2 seeds 7/42) is run near the player for a minute at day and a minute at dawn (waking up),
 * and every villager frame is checked:
 * - teleport: a visible villager moving farther in one 0.1 s tick than the fastest walk allows (getting into / out of
 *   bed is indoors and not drawn, so it does not count);
 * - air-work: 'work' while the node it works is down or out of reach (> 2 m), or the building it works is > 6 m away;
 * - walking in place: 'walk' with no movement.
 * Found and fixed by this set: builders walking in place for minutes beside the wall (arrive 0.6 m short of a 2.2 m
 * check; also after the project ended), two of three villagers on one tree chopping air when the third felled it,
 * and trees inside a house footprint chopped from 2 m away.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { isAbed } from '../shared/world/village-day.ts';

const DT = 0.1;
const MAX_STEP = 1.35 * DT * 1.5 + 0.05;

function audit(seed: number, V: 1 | 2) {
  const g = createGame({ seed, mapId: 'moontrail', worldV: V } as never);
  const st = g.state;
  const out = { frames: 0, teleports: 0, airWork: 0, walkInPlace: 0, work: 0, examples: [] as string[] };
  const note = (s: string) => out.examples.length < 8 && out.examples.push(s);
  for (const tod of [0.42, 0.2]) {
    for (const v of st.villages) {
      st.timeOfDay = tod;
      st.player.position.x = v.center.x + 3;
      st.player.position.z = v.center.z + 3;
      st.player.position.y = g.heightAt(st.player.position.x, st.player.position.z) + 1;
      const prev = new Map<string, { x: number; z: number; abed: boolean }>();
      for (let i = 0; i < 600; i++) {
        g.tick(DT);
        for (const n of st.npcs) {
          if (n.villageId !== v.id) continue;
          const abed = isAbed(n);
          const p = prev.get(n.id);
          prev.set(n.id, { x: n.x, z: n.z, abed });
          if (abed || n.hiredT > 0) continue;
          out.frames++;
          if (p && !p.abed) {
            const d = Math.hypot(n.x - p.x, n.z - p.z);
            if (d > MAX_STEP) {
              out.teleports++;
              note(`teleport ${n.id} ${n.profession} ${n.taskKind} ${d.toFixed(2)} m`);
            }
            if (n.anim === 'walk' && d < 0.005) {
              out.walkInPlace++;
              note(`walk in place ${n.id} ${n.profession} ${n.taskKind} ${n.taskTargetId}`);
            }
          }
          if (n.anim === 'work') {
            out.work++;
            const tgt = String(n.taskTargetId ?? '');
            const node = st.resources.find((r) => r.id === tgt);
            const b = v.buildings.find((x) => x.id === tgt);
            const bad = node ? node.hp <= 0 || Math.hypot(node.x - n.x, node.z - n.z) > 2 : b ? Math.hypot(b.x - n.x, b.z - n.z) > 6 : false;
            if (bad) {
              out.airWork++;
              note(`air-work ${n.id} ${n.taskKind} ${tgt}`);
            }
          }
        }
      }
    }
  }
  return out;
}

describe('W-C2a villager QA regression set', () => {
  it.each([
    [1, 1],
    [42, 1],
    [7, 2],
    [42, 2],
  ] as const)('seed %i v%i: no teleports, no air-work, no walking in place', (seed, V) => {
    const r = audit(seed, V);
    console.log(`[W-C2a] seed ${seed} v${V}: ${r.frames} villager frames, ${r.work} working, teleports ${r.teleports}, air-work ${r.airWork}, walk-in-place ${r.walkInPlace}${r.examples.length ? '\n  ' + r.examples.join('\n  ') : ''}`);
    expect(r.work, 'villagers do work').toBeGreaterThan(1000);
    expect(r.teleports).toBe(0);
    expect(r.airWork).toBe(0);
    expect(r.walkInPlace).toBe(0);
  }, 120_000);
});
