/**
 * WORLD W143 V1-KIDS-PLAY — the visitor's child plays at the glade (client/src/render/world2/v1-wood-visitors.ts, pure, on
 * a real v1 world): while the parent sits on the log the child sits a little, runs laps round the old giant inside the
 * flower ring, and is back on the log before the parent gets up; a short sit leaves no time to play.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { travellerAt, travellerWhen } from '../shared/world/travellers.ts';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { v1Hearts, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';
import { V1_GLADE, v1Glades } from '../client/src/render/world2/v1-giant-glade.ts';
import { V1_KIDS, V1_KIDS_PLAY, V1_VISITORS, kidPlayAt, v1WoodVisitorPlans, visitorHasKid, visitorKidAt } from '../client/src/render/world2/v1-wood-visitors.ts';

const st = createGame({ seed: 42, worldV: 1 } as never).state;
afterEach(() => { resetV1Trees(st); v1Hearts.length = 0; });

describe('W143 v1 kids play', () => {
  it('kidPlayAt: sit, run out, laps on the circle, run back, sit; a short sit is all sitting', () => {
    const P = V1_KIDS_PLAY, giant = { x: 0, z: 0 }, seat = { x: 0, z: 4.2 };
    expect(kidPlayAt(seat, Math.PI, giant, 1, 3, 35).clip).toBe('sit');
    const out = kidPlayAt(seat, Math.PI, giant, 1, P.sitFirstS + 0.5, 35);
    expect(out.clip).toBe('run');
    expect(out.lift).toBe(0);
    let turned = 0, prevA: number | null = null, onCircle = 0;
    for (let u = 0; u <= 35; u += 0.02) {
      const q = kidPlayAt(seat, Math.PI, giant, -1, u, 35);
      const r = Math.hypot(q.x, q.z);
      if (q.clip === 'run' && Math.abs(r - P.lapR) < 1e-9) {
        onCircle++;
        const a = Math.atan2(q.z, q.x);
        if (prevA !== null) turned += Math.atan2(Math.sin(a - prevA), Math.cos(a - prevA));
        prevA = a;
      }
    }
    expect(onCircle).toBeGreaterThan(100);
    expect(turned / (2 * Math.PI)).toBeCloseTo(-P.laps, 1); // two laps, clockwise for dir −1
    const end = kidPlayAt(seat, Math.PI, giant, 1, 35 - 1, 35);
    expect(end).toEqual({ x: seat.x, z: seat.z, yaw: Math.PI, clip: 'sit', lift: V1_KIDS.sitLift });
    for (let u = 0; u < 12; u += 0.5) expect(kidPlayAt(seat, Math.PI, giant, 1, u, 12).clip).toBe('sit'); // no time to play
    // the circle lies inside the glade's flower ring
    expect(P.lapR).toBeLessThan(V1_GLADE.flowerIn);
  });

  it('on a real glade: up from the log mid-sit, round the giant, back on the log before the parent rises', () => {
    resetV1Trees(st);
    const c = createHeightContext(st.seed, st.mapId, 1);
    const ux = c.camp.x - c.lake.x, uz = c.camp.z - c.lake.z, ul = Math.hypot(ux, uz) || 1;
    const cx = c.camp.x + (ux / ul) * 230, cz = c.camp.z + (uz / ul) * 230;
    for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) noteV1Tree(cx + x, cz + z);
    const w = v1Woodlands(st).find((q) => q.id)!;
    v1Hearts.push({ id: w.id, x: w.x, z: w.z, scale: 3, cleared: 0, kind: 'CommonTree_1.glb' });
    const real = v1WoodVisitorPlans(st)[0]!;
    const g = v1Glades(st)[0]!;
    let plan = real;
    for (let k = 0; !visitorHasKid(plan); k++) plan = { ...real, phase: real.phase + k * 0.37 };
    const mid = travellerWhen(plan, 'sit', 'glade:')!; // the parent's mid-sit; the child is lagS behind
    const start = mid - V1_VISITORS.sitS / 2 + V1_KIDS.lagS;
    let ran = 0;
    for (let u = 0.5; u < V1_VISITORS.sitS - V1_KIDS.lagS; u += 0.25) {
      const k = visitorKidAt(plan, start + u)!;
      expect(travellerAt(plan, start + u).clip).toBe('sit');
      if (k.clip === 'run') {
        ran++;
        expect(Math.hypot(k.x - g.giant.x, k.z - g.giant.z)).toBeLessThanOrEqual(Math.hypot(g.giant.x - g.seat.x, g.giant.z - g.seat.z) + V1_KIDS.logM + 1e-6);
      }
    }
    expect(ran * 0.25).toBeGreaterThan(8);
    const last = visitorKidAt(plan, start + V1_VISITORS.sitS - V1_KIDS.lagS - 1)!;
    expect(last.clip).toBe('sit');
  });
});
