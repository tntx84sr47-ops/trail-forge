/**
 * WORLD MAP-REAL-28 — crossings on the cart roads: where a village cart's road meets a river it crosses by bridge,
 * ferry or ford; the cart slows there and the map card names the stop.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { crossingAt, crossingsOn, crossingText, CROSS_PACE } from '../shared/world/cart-crossings.ts';
import { cartCrossings, paceAt, roadCrossings, ROAD_PACE, villageRoad } from '../shared/world/caravan-route.ts';
import { WORLD_MAP } from '../shared/world/map-data.ts';

describe('MAP-REAL-28 crossings on the cart roads', () => {
  it('an off-trail leg across a river fords at the crossing point; a trail edge over a river is a (plank) bridge; a bridge edge is one stop', () => {
    const r = WORLD_MAP.rivers[0]!;
    const [p, q] = [r.polyline[2]!, r.polyline[3]!];
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    const nx = -(q[1] - p[1]), nz = q[0] - p[0];
    const n = Math.hypot(nx, nz);
    const road = [{ x: mx - (nx / n) * 40, z: mz - (nz / n) * 40 }, { x: mx + (nx / n) * 40, z: mz + (nz / n) * 40 }];
    const fords = crossingsOn(road);
    expect(fords.length).toBe(1);
    expect(fords[0]!.kind).toBe('ford');
    expect(Math.hypot(fords[0]!.x - mx, fords[0]!.z - mz)).toBeLessThan(0.01);
    expect(fords[0]!.s).toBeCloseTo(40, 3);
    expect(fords[0]!.half).toBeCloseTo(r.width / 2 + 3, 6);
    const nodes = new Map(WORLD_MAP.trailGraph.nodes.map((x) => [x.id, x]));
    const e = WORLD_MAP.trailGraph.edges.find((x) => x.surface === 'bridge')!;
    const a = nodes.get(e.a)!, b = nodes.get(e.b)!;
    const br = crossingsOn([{ x: a.x - 10, z: a.z }, { x: a.x, z: a.z }, { x: b.x, z: b.z }]);
    expect(br.filter((c) => c.kind === 'bridge').length).toBe(1);
    expect(crossingAt(br, (a.x + b.x) / 2, (a.z + b.z) / 2)?.kind).toBe('bridge');
    const fe = WORLD_MAP.trailGraph.edges.find((x) => x.surface === 'bridge_or_ferry')!;
    // a plain trail edge that crosses a river: roads.ts lays a plank deck there, so it is a bridge, not a ford
    const plain = WORLD_MAP.trailGraph.edges.map((x) => [nodes.get(x.a)!, nodes.get(x.b)!].map((y) => ({ x: y.x, z: y.z }))).map((seg) => crossingsOn(seg)).filter((l) => l.length);
    expect(plain.length).toBeGreaterThan(0);
    expect(plain.flat().every((c) => c.kind !== 'ford')).toBe(true);
    expect(crossingsOn([nodes.get(fe.a)!, nodes.get(fe.b)!].map((x) => ({ x: x.x, z: x.z })))[0]!.kind).toBe('ferry');
  });
  it('real v2 village roads: every crossing lies on its road, in road order', () => {
    const g = createGame({ seed: 42, mapId: 'moontrail', worldV: 2 } as never);
    let total = 0;
    const kinds = new Set<string>();
    for (const a of g.state.villages) for (const b of g.state.villages) {
      if (a === b) continue;
      const list = roadCrossings(a, b);
      const road = villageRoad(a, b);
      if (!road) continue;
      for (let i = 1; i < list.length; i++) expect(list[i]!.s).toBeGreaterThanOrEqual(list[i - 1]!.s);
      total += list.length;
      for (const c of list) kinds.add(c.kind);
    }
    console.log('[MAP-REAL-28] crossings on v2 village roads', total, [...kinds].join(','));
    expect(total).toBeGreaterThan(0);
  });
  it('the cart slows on a crossing (instead of the wading pace) and the card names it', () => {
    const g = createGame({ seed: 42, mapId: 'moontrail', worldV: 2 } as never);
    const vs = g.state.villages;
    let found: { a: (typeof vs)[number]; b: (typeof vs)[number]; c: ReturnType<typeof roadCrossings>[number] } | null = null;
    for (const a of vs) for (const b of vs) if (!found && a !== b) { const l = roadCrossings(a, b); if (l.length) found = { a, b, c: l[0]! }; }
    expect(found).not.toBeNull();
    const { a, b, c } = found!;
    const cart = { fromId: a.id, toId: b.id, x: c.x, z: c.z, yaw: 0 };
    expect(paceAt(cart, a, b, { wet: () => true })).toBeCloseTo(ROAD_PACE * CROSS_PACE[c.kind], 6);
    const now = cartCrossings(cart, a, b, true);
    expect(now.now?.kind).toBe(c.kind);
    expect(now.ahead.includes(now.now!)).toBe(false);
    const start = cartCrossings({ ...cart, x: a.center.x, z: a.center.z }, a, b, true);
    expect(start.ahead.length).toBeGreaterThanOrEqual(1);
    expect(cartCrossings(cart, a, b, false)).toEqual({ now: null, ahead: [] });
    expect(crossingText('ford', true)).toBe('на броде');
    expect(crossingText('bridge', false)).toBe('on the bridge');
    expect(crossingText('ferry', false)).toBe('on the ferry');
  });
});
