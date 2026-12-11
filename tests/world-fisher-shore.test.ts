/**
 * T-36 N5 — fishers fish at the water's edge: a fisher of a village near water walks to a dry shore spot, faces the
 * water and works ('work' anim = fishing rod on the client), with dry feet. A village by the water keeps one fisher
 * (before, the profession was seeded and rebalanced away on the first tick); a village with no water near has none.
 * Shore spots are dry, next to water, cached.
 */
import { LEGACY_SKY_CLOCK } from '../shared/world-climate.ts'; // whole days in a few hundred sim seconds: the legacy 4.8-minute sky clock
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { shoreSpots, villagerWet, waterYaw } from '../shared/world/npc-water.ts';

const SEED = 42;

describe.each([1, 2] as const)('fishers at the shore (world v%i)', (V) => {
  const c = createHeightContext(SEED, 'moontrail', V);
  const wet = villagerWet(c);

  it('shore spots: dry, water within 2.5 m in the facing direction, cached per centre', () => {
    const g = createGame({ seed: SEED, worldV: V, skyClock: LEGACY_SKY_CLOCK });
    let villagesWithShore = 0;
    for (const v of g.state.villages) {
      const s = shoreSpots(wet, v.center.x, v.center.z);
      expect(shoreSpots(wet, v.center.x, v.center.z)).toBe(s);
      if (s.length) villagesWithShore++;
      for (const p of s) {
        expect(wet(p.x, p.z)).toBe(false);
        expect(wet(p.x + Math.sin(p.yaw) * 2.5, p.z + Math.cos(p.yaw) * 2.5)).toBe(true);
        expect(Math.hypot(p.x - v.center.x, p.z - v.center.z)).toBeLessThanOrEqual(111);
      }
    }
    expect(villagesWithShore).toBeGreaterThan(0);
    expect(waterYaw(wet, c.lake.x, c.lake.z)).not.toBeNull();
  });

  it('the village by the water has a fisher who walks to the shore and fishes facing the water, dry', () => {
    const g = createGame({ seed: SEED, worldV: V, skyClock: LEGACY_SKY_CLOCK });
    const v = g.state.villages.find((x) => shoreSpots(wet, x.center.x, x.center.z).length)!;
    const far = g.state.villages.filter((x) => !shoreSpots(wet, x.center.x, x.center.z).length);
    g.state.player.position.x = v.center.x + 6;
    g.state.player.position.z = v.center.z + 6;
    g.state.timeOfDay = 0.2; // WQ2: a working day (the 3 minutes would otherwise run into supper and bedtime)
    let fishing = 0;
    let wetSteps = 0;
    const spotsUsed = new Set<string>();
    for (let i = 0; i < 3 * 60 * 10; i++) {
      g.state.weather = 'clear'; // W-C2: a fair day (a storm sends everyone under the eaves: its own test in world-village-day)
      g.tick(0.1);
      for (const n of g.state.npcs) {
        if (n.villageId !== v.id || n.profession !== 'fisher') continue;
        if (n.taskTargetId === 'shore' && n.anim === 'work') spotsUsed.add(`${n.id}@${n.tx},${n.tz}`);
        if (n.hiredT <= 0 && wet(n.x, n.z) && i > 600) wetSteps++;
        if (n.taskKind === 'yard' && n.taskTargetId === 'shore' && n.anim === 'work') {
          fishing++;
          expect(wet(n.x + Math.sin(n.yaw) * 2.5, n.z + Math.cos(n.yaw) * 2.5)).toBe(true);
        }
      }
    }
    expect(g.state.npcs.filter((n) => n.villageId === v.id && n.profession === 'fisher').length).toBe(1);
    for (const f of far) expect(g.state.npcs.some((n) => n.villageId === f.id && n.profession === 'fisher'), f.id).toBe(false);
    expect(fishing).toBeGreaterThan(100);
    expect(wetSteps).toBe(0);
    expect(spotsUsed.size).toBeLessThanOrEqual(3); // stays at a spot between casts (a new one only after other errands)
  }, 60_000);
});
