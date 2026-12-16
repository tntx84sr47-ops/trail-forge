/**
 * WORLD W140 V1-GIANT-GLADE — the glade round each old giant (client/src/render/world2/v1-giant-glade.ts, pure, on a real
 * v1 world): one per trail; the log lies beside the trail's end, across the view of the giant, the seat in front of it
 * facing the giant; the flowers ring the giant's foot and leave the way in open; the W138 visitor sits on the log.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { travellerAt, travellerWhen } from '../shared/world/travellers.ts';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { v1Hearts, v1WoodTrails, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';
import { V1_GLADE, v1Glades } from '../client/src/render/world2/v1-giant-glade.ts';
import { V1_VISITORS, v1WoodVisitorPlans } from '../client/src/render/world2/v1-wood-visitors.ts';

const st = createGame({ seed: 42, worldV: 1 } as never).state;
afterEach(() => { resetV1Trees(st); v1Hearts.length = 0; });

describe('W140 v1 giant glade', () => {
  it('no trails: no glades', () => {
    v1Hearts.length = 0;
    expect(v1Glades(st)).toEqual([]);
  });

  it('a log beside the trail end facing the giant, flowers round its foot, and the visitor sits there', () => {
    resetV1Trees(st);
    const c = createHeightContext(st.seed, st.mapId, 1);
    const ux = c.camp.x - c.lake.x, uz = c.camp.z - c.lake.z, ul = Math.hypot(ux, uz) || 1;
    const cx = c.camp.x + (ux / ul) * 230, cz = c.camp.z + (uz / ul) * 230;
    for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) noteV1Tree(cx + x, cz + z);
    const w = v1Woodlands(st).find((q) => q.id)!;
    v1Hearts.push({ id: w.id, x: w.x, z: w.z, scale: 3, cleared: 0, kind: 'PineTree_1.glb' });
    const [t] = v1WoodTrails(st);
    const glades = v1Glades(st);
    expect(glades.length).toBe(1);
    const g = glades[0]!, end = t!.pts[t!.pts.length - 1]!;
    expect(g.stand).toEqual({ x: end.x, z: end.z });
    // the log: beside the end (about sideM to the side, a little back), its axis square to the view of the giant
    const d = Math.hypot(g.log.x - end.x, g.log.z - end.z);
    expect(d).toBeGreaterThan(V1_GLADE.sideM - 0.01);
    expect(d).toBeLessThan(V1_GLADE.sideM + 0.7);
    const tg = { x: g.giant.x - g.log.x, z: g.giant.z - g.log.z }, tl = Math.hypot(tg.x, tg.z);
    expect(Math.abs((g.axis.x * tg.x + g.axis.z * tg.z) / tl)).toBeLessThan(1e-9);
    expect(Math.hypot(g.axis.x, g.axis.z)).toBeCloseTo(1, 9);
    // the seat: seatFwd in front of the log toward the giant, facing it
    expect(Math.hypot(g.seat.x - g.log.x, g.seat.z - g.log.z)).toBeCloseTo(V1_GLADE.seatFwd, 9);
    expect(g.seatYaw).toBeCloseTo(Math.atan2(tg.x, tg.z), 9);
    // the flowers: in the ring, none on the way in
    expect(g.flowers.length).toBeGreaterThan(6);
    expect(g.flowers.length).toBeLessThanOrEqual(V1_GLADE.flowers);
    const inAng = Math.atan2(end.z - g.giant.z, end.x - g.giant.x);
    for (const f of g.flowers) {
      const r = Math.hypot(f.x - g.giant.x, f.z - g.giant.z);
      expect(r).toBeGreaterThanOrEqual(V1_GLADE.flowerIn - 1e-9);
      expect(r).toBeLessThanOrEqual(V1_GLADE.flowerOut + 1e-9);
      const a = Math.atan2(f.z - g.giant.z, f.x - g.giant.x);
      expect(Math.abs(Math.atan2(Math.sin(a - inAng), Math.cos(a - inAng)))).toBeGreaterThanOrEqual(V1_GLADE.openRad);
    }
    // the visitor: a stand at the end, then sitting on the log facing the giant
    const p = v1WoodVisitorPlans(st)[0]!;
    const ts = travellerWhen(p, 'sit', 'glade:')!;
    const sit = travellerAt(p, ts);
    expect(sit.clip).toBe('sit');
    expect(Math.hypot(sit.x - g.seat.x, sit.z - g.seat.z)).toBeLessThan(1e-9);
    expect(sit.yaw).toBeCloseTo(g.seatYaw, 9);
    expect(p.segs.find((s) => s.clip === 'sit')!.dur).toBe(V1_VISITORS.sitS);
    expect(v1Glades(st)).toBe(glades); // memo
  });
});
