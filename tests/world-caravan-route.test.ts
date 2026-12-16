/**
 * WORLD MAP-REAL-26 — village caravans keep to the trail graph on v2 worlds: routePath gives a connected road between
 * two village centres, followRoad walks its waypoints and delivers at the centre, v1 keeps the straight drive.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { routePath, routeLength } from '../shared/world/route-length.ts';
import { CART_WEATHER, CLIMB_MIN, DESCENT_MAX, followRoad, paceAt, ROAD_PACE, roadAhead, roadLeft, villageRoad, WADE } from '../shared/world/caravan-route.ts';
import { CARAVAN_WEATHER } from '../shared/caravan.ts';
import { etaText } from '../client/src/ui/panels/map-life.ts';

const len = (pts: { x: number; z: number }[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i]!.x, p.z - pts[i]!.z), 0);

function v2Pair() {
  const g = createGame({ seed: 3, worldV: 2 });
  const vs = g.state.villages;
  for (const a of vs) for (const b of vs) {
    if (a === b) continue;
    const r = villageRoad(a, b);
    if (r && r.length > 3) return { g, a, b, r };
  }
  throw new Error('no v2 village pair joined by a road');
}

describe('MAP-REAL-26 caravans on the roads', () => {
  it('routePath starts and ends at the two points and matches routeLength', () => {
    const { a, b, r } = v2Pair();
    expect(r[0]).toEqual({ x: a.center.x, z: a.center.z });
    expect(r[r.length - 1]).toEqual({ x: b.center.x, z: b.center.z });
    const rl = routeLength(a.center, b.center);
    expect(rl).not.toBeNull();
    expect(len(r)).toBeGreaterThanOrEqual(Math.hypot(b.center.x - a.center.x, b.center.z - a.center.z) - 1e-6);
    expect(Math.abs(len(r) - rl!)).toBeLessThan(rl! * 0.25 + 5);
  });
  it('a point far off every trail gets no road (straight drive kept)', () => {
    expect(routePath({ x: 1e6, z: 1e6 }, { x: 0, z: 0 })).toBeNull();
  });
  it('followRoad walks the waypoints, faces the way and reaches the destination centre', () => {
    const { a, b, r } = v2Pair();
    const c = { fromId: a.id, toId: b.id, x: a.center.x, z: a.center.z, yaw: 0 } as { fromId: string; toId: string; x: number; z: number; yaw: number; leg?: number };
    expect(followRoad(c, a, b, 2, true)).toBe(true);
    expect(c.leg).toBeGreaterThanOrEqual(1);
    let maxOff = 0;
    for (let i = 0; i < 20000 && Math.hypot(b.center.x - c.x, b.center.z - c.z) >= 3; i++) {
      followRoad(c, a, b, 3.2 * 0.5, true);
      // never more than a step away from some road segment
      let best = Infinity;
      for (let k = 1; k < r.length; k++) {
        const p = r[k - 1]!, q = r[k]!;
        const vx = q.x - p.x, vz = q.z - p.z;
        const t = Math.max(0, Math.min(1, ((c.x - p.x) * vx + (c.z - p.z) * vz) / (vx * vx + vz * vz || 1)));
        best = Math.min(best, Math.hypot(p.x + vx * t - c.x, p.z + vz * t - c.z));
      }
      maxOff = Math.max(maxOff, best);
    }
    expect(Math.hypot(b.center.x - c.x, b.center.z - c.z)).toBeLessThan(3);
    expect(maxOff).toBeLessThan(0.01);
    const ahead = roadAhead(c, a, b, true)!;
    expect(ahead[0]).toEqual({ x: c.x, z: c.z });
  });
  it('the village sim delivers a v2 caravan along the road; v1 drives straight', () => {
    const { g, a, b, r } = v2Pair();
    const st = g.state;
    st.caravans = [{ id: 'car-t', fromId: a.id, toId: b.id, x: a.center.x, z: a.center.z, yaw: 0, horse: true, cargo: { wood: 5 }, progress: 0 } as never];
    const before = b.relations[a.id] ?? 0;
    const midWay = r[Math.floor(r.length / 2)]!;
    let passedNear = Infinity;
    for (let i = 0; i < 4000 && st.caravans.some((c) => c.id === 'car-t'); i++) {
      g.tick(0.5);
      const c = st.caravans.find((x) => x.id === 'car-t');
      if (c) passedNear = Math.min(passedNear, Math.hypot(c.x - midWay.x, c.z - midWay.z));
    }
    expect(st.caravans.some((c) => c.id === 'car-t')).toBe(false);
    expect(passedNear).toBeLessThan(3);
    expect(b.relations[a.id] ?? 0).toBeGreaterThan(before); // delivered: +8 relations (stock itself is eaten meanwhile)
    const c1 = { fromId: a.id, toId: b.id, x: 0, z: 0, yaw: 0 };
    expect(followRoad(c1, a, b, 1, false)).toBe(false);
    expect(c1).toEqual({ fromId: a.id, toId: b.id, x: 0, z: 0, yaw: 0 });
    expect(roadAhead(c1, a, b, false)).toBeNull();
  });

  it('MAP-REAL-27: the pace follows the grade, the weather and shallow water', () => {
    const { a, b, r } = v2Pair();
    expect(CART_WEATHER).toEqual(CARAVAN_WEATHER);
    const k = r.findIndex((p, i) => i > 0 && Math.hypot(p.x - r[i - 1]!.x, p.z - r[i - 1]!.z) > 8); // a leg longer than the grade look
    const c = { fromId: a.id, toId: b.id, x: r[k - 1]!.x, z: r[k - 1]!.z, yaw: 0, leg: k };
    const t = r[k]!;
    const ux = (t.x - c.x) / Math.hypot(t.x - c.x, t.z - c.z), uz = (t.z - c.z) / Math.hypot(t.x - c.x, t.z - c.z);
    const slope = (g: number) => (x: number, z: number) => g * ((x - c.x) * ux + (z - c.z) * uz); // height rises g per metre along the leg
    expect(paceAt(c, a, b, { heightAt: slope(0) })).toBeCloseTo(ROAD_PACE, 6);
    expect(paceAt(c, a, b, { heightAt: slope(0.1) })).toBeCloseTo(ROAD_PACE * 0.6, 3);
    expect(paceAt(c, a, b, { heightAt: slope(0.5) })).toBeCloseTo(ROAD_PACE * CLIMB_MIN, 6);
    expect(paceAt(c, a, b, { heightAt: slope(-0.05) })).toBeCloseTo(ROAD_PACE * 1.075, 3);
    expect(paceAt(c, a, b, { heightAt: slope(-0.5) })).toBeCloseTo(ROAD_PACE * DESCENT_MAX, 6);
    expect(paceAt(c, a, b, { weather: 'rain' })).toBeCloseTo(ROAD_PACE * 0.88, 6);
    expect(paceAt(c, a, b, { weather: 'storm', wet: () => true })).toBeCloseTo(ROAD_PACE * 0.75 * WADE, 6);
  });
  it('MAP-REAL-27: road metres left shrink as the cart rolls; the card ETA reads in minutes', () => {
    const { a, b, r } = v2Pair();
    const c = { fromId: a.id, toId: b.id, x: a.center.x, z: a.center.z, yaw: 0 } as { fromId: string; toId: string; x: number; z: number; yaw: number; leg?: number };
    const full = roadLeft(c, a, b, true)!;
    expect(full).toBeCloseTo(len(r), 3);
    followRoad(c, a, b, 50, true);
    expect(roadLeft(c, a, b, true)!).toBeCloseTo(full - 50, 3);
    expect(roadLeft(c, a, b, false)).toBeNull();
    expect(etaText(600, 4.8, false)).toBe('~2 min');
    expect(etaText(600, 4.8, true)).toBe('~2 мин');
    expect(etaText(30, 4.8, false)).toBe('<1 min');
  });
});
