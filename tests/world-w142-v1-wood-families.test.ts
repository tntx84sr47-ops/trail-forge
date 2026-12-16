/**
 * WORLD W142 V1-WOOD-FAMILIES — the wood visitors' children (client/src/render/world2/v1-wood-visitors.ts, pure, on a
 * real v1 world): about half the visitors bring one; it walks the same way a step behind, stands beside the parent under
 * the giant and sits next to them on the W140 log, never jumping; at home it is not drawn.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { travellerAt, travellerWhen, type TravellerPlan } from '../shared/world/travellers.ts';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { v1Hearts, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';
import { v1Glades } from '../client/src/render/world2/v1-giant-glade.ts';
import { V1_KIDS, V1_VISITORS, v1WoodVisitorPlans, visitorAway, visitorHasKid, visitorKidAt } from '../client/src/render/world2/v1-wood-visitors.ts';

const st = createGame({ seed: 42, worldV: 1 } as never).state;
afterEach(() => { resetV1Trees(st); v1Hearts.length = 0; });

describe('W142 v1 wood families', () => {
  it('about half the visitors bring a child, the same every time; only wood visitors', () => {
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const p = { id: `wv:wood:${i}`, phase: i * 3.7 } as TravellerPlan;
      const k = visitorHasKid(p);
      expect(visitorHasKid(p)).toBe(k);
      if (k) n++;
    }
    expect(n / 400).toBeGreaterThan(0.38);
    expect(n / 400).toBeLessThan(0.62);
    expect(visitorHasKid({ id: 'v1w:0', phase: 1 } as TravellerPlan)).toBe(false);
  });

  it('a step behind on the way, beside the parent at the giant, next to them on the log, never jumping', () => {
    resetV1Trees(st);
    const c = createHeightContext(st.seed, st.mapId, 1);
    const ux = c.camp.x - c.lake.x, uz = c.camp.z - c.lake.z, ul = Math.hypot(ux, uz) || 1;
    const cx = c.camp.x + (ux / ul) * 230, cz = c.camp.z + (uz / ul) * 230;
    for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) noteV1Tree(cx + x, cz + z);
    const w = v1Woodlands(st).find((q) => q.id)!;
    v1Hearts.push({ id: w.id, x: w.x, z: w.z, scale: 3, cleared: 0, kind: 'PineTree_1.glb' });
    const real = v1WoodVisitorPlans(st)[0]!;
    const g = v1Glades(st)[0]!;
    // the same plan on a clock where this visitor brings a child
    let plan = real;
    for (let k = 0; !visitorHasKid(plan); k++) plan = { ...real, phase: real.phase + k * 0.37 };
    // walking: the plan lagS earlier
    // a time well into a walk (the way is many short steps): the last lagS + 1 s all walking
    const walkSeg = plan.segs.findIndex((s, i) => i > 0 && plan.segs.slice(0, i + 1).filter((q) => q.t0 >= s.t0 - V1_KIDS.lagS - 1).every((q) => q.clip === 'walk') && s.t0 > V1_KIDS.lagS + 1);
    const tw = plan.segs[walkSeg]!.t0 + 0.01 - plan.phase;
    const kw = visitorKidAt(plan, tw)!, back = travellerAt(plan, tw - V1_KIDS.lagS);
    expect(kw.id).toBe(plan.id.replace('wv:', 'wvk:'));
    expect(kw.clip).toBe('walk');
    expect(Math.hypot(kw.x - back.x, kw.z - back.z)).toBeLessThan(1e-9);
    // sitting: on the log, logM along it from the parent, facing the giant like them, lifted to the log's top
    // early in the sit (W143: later the child gets up to play round the giant)
    const ts = travellerWhen(plan, 'sit', 'glade:')! - V1_VISITORS.sitS / 2 + V1_KIDS.lagS + 3;
    const par = travellerAt(plan, ts), ks = visitorKidAt(plan, ts)!;
    expect(ks.clip).toBe('sit');
    expect(Math.hypot(ks.x - par.x, ks.z - par.z)).toBeCloseTo(V1_KIDS.logM, 6);
    expect(Math.abs((ks.x - par.x) * g.axis.x + (ks.z - par.z) * g.axis.z)).toBeCloseTo(V1_KIDS.logM, 6);
    expect(ks.yaw).toBeCloseTo(g.seatYaw, 9);
    expect(ks.lift).toBe(V1_KIDS.sitLift);
    // standing under the giant: beside the parent
    const tg = travellerWhen(plan, 'idle', 'giant:')!;
    const pg = travellerAt(plan, tg), kg = visitorKidAt(plan, tg)!;
    expect(Math.hypot(kg.x - pg.x, kg.z - pg.z)).toBeCloseTo(V1_KIDS.besideM, 6);
    // over the whole cycle: never a jump (a stroll is 1 m/s, easing at most ~2×; W143: the play runs at 2.4 m/s), hidden only while the plan is at home
    let prev: { x: number; z: number } | null = null, hidden = 0;
    const dt = 0.05;
    for (let t = 0; t < plan.cycle; t += dt) {
      const k = visitorKidAt(plan, t);
      if (!k) {
        hidden++;
        expect(visitorAway(travellerAt(plan, t - V1_KIDS.lagS).at)).toBe(true);
        prev = null;
        continue;
      }
      if (prev) expect(Math.hypot(k.x - prev.x, k.z - prev.z)).toBeLessThan(2.6 * dt + 1e-6);
      prev = k;
    }
    expect(hidden * dt).toBeGreaterThan(100); // home a while (homeS)
  });
});
