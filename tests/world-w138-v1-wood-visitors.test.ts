/**
 * WORLD W138 V1-WOOD-VISITORS — a villager walks out to each wood's old giant (client/src/render/world2/v1-wood-visitors.ts,
 * pure, on a real v1 world): none without trails; with a giant, one plan per trail that starts in a village, follows the
 * ways (footpath, then the trail) to the trail's end, stands there facing the giant, walks home and stays away a while;
 * the wayfarer clock (travellerAt) gives those poses. And the graph search joins lines that meet.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { travellerAt, travellerWhen } from '../shared/world/travellers.ts';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { v1Hearts, v1WoodTrails, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';
import { V1_VISITORS, v1WoodVisitorPlans, visitorAway, wayFromVillage } from '../client/src/render/world2/v1-wood-visitors.ts';
import { v1Glades } from '../client/src/render/world2/v1-giant-glade.ts';

const st = createGame({ seed: 42, worldV: 1 } as never).state;
afterEach(() => { resetV1Trees(st); v1Hearts.length = 0; });

describe('W138 v1 wood visitors', () => {
  it('no trails: no visitors', () => {
    v1Hearts.length = 0;
    expect(v1WoodVisitorPlans(st)).toEqual([]);
  });

  it('the way home joins two lines that meet, and starts inside a village', () => {
    const vil = [{ id: 'v', x: 0, z: 0, r: 10 }];
    const path = [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 40, z: 0 }];
    const trail = [{ x: 40.5, z: 1 }, { x: 40, z: 30 }, { x: 40, z: 60 }];
    const w = wayFromVillage([path, trail], vil, { x: 40, z: 60 })!;
    expect(w.village).toBe('v');
    expect(Math.hypot(w.pts[0]!.x, w.pts[0]!.z)).toBeLessThanOrEqual(10);
    expect(w.pts[w.pts.length - 1]).toEqual({ x: 40, z: 60 });
    expect(wayFromVillage([trail], vil, { x: 40, z: 60 })).toBeNull(); // no way to a village
  });

  it('one visitor per trail: from a village to under the giant and back, then away', () => {
    resetV1Trees(st);
    // a wood out from the camp on dry ground, away from the lake (as the W135 test)
    const c = createHeightContext(st.seed, st.mapId, 1);
    const ux = c.camp.x - c.lake.x, uz = c.camp.z - c.lake.z, ul = Math.hypot(ux, uz) || 1;
    const cx = c.camp.x + (ux / ul) * 230, cz = c.camp.z + (uz / ul) * 230; // clear of Ridge (a wood by a village is not named)
    for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) noteV1Tree(cx + x, cz + z);
    const w = v1Woodlands(st).find((q) => q.id)!;
    expect(w).toBeTruthy();
    v1Hearts.push({ id: w.id, x: w.x, z: w.z, scale: 3, cleared: 0, kind: 'PineTree_1.glb' });
    const trails = v1WoodTrails(st);
    expect(trails.length).toBe(1);
    const plans = v1WoodVisitorPlans(st);
    expect(plans.length).toBe(1);
    const p = plans[0]!;
    expect(p.id).toBe(`wv:${w.id}`);
    // starts inside its village
    const v = st.villages.find((q) => q.id === p.from)!;
    const s0 = p.segs[0]!;
    expect(Math.hypot(s0.ax - v.center.x, s0.az - v.center.z)).toBeLessThanOrEqual(v.radius + 1e-6);
    // under the giant: at the trail's end, standing, facing the giant
    const tLinger = travellerWhen(p, 'idle', 'giant:')!;
    const g = travellerAt(p, tLinger);
    const end = trails[0]!.pts[trails[0]!.pts.length - 1]!;
    expect(g.clip).toBe('idle');
    expect(Math.hypot(g.x - end.x, g.z - end.z)).toBeLessThan(0.01);
    expect(Math.abs(g.yaw - Math.atan2(w.x - g.x, w.z - g.z))).toBeLessThan(1e-9);
    // home: away (not drawn) at its village
    const tAway = travellerWhen(p, 'idle', 'away:')!;
    expect(visitorAway(travellerAt(p, tAway).at)).toBe(true);
    // the cycle: walk there + linger + walk back + home, at the stroll speed
    // (W140: with the glade, a shorter stand, the steps to its log and back, and the sit)
    const gl = v1Glades(st).find((q) => q.id === w.id)!;
    const toLog = Math.hypot(gl.seat.x - end.x, gl.seat.z - end.z);
    expect(p.cycle).toBeCloseTo((2 * p.length + 2 * toLog) / V1_VISITORS.speed + V1_VISITORS.standS + V1_VISITORS.sitS + V1_VISITORS.homeS, 3);
    // memo
    expect(v1WoodVisitorPlans(st)).toBe(plans);
  });
});
