import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext, type HeightContext } from '../shared/terrain.ts';
import { findPath, NAV_CELL, type P2 } from '../shared/world/path.ts';
import { walkPathTick, walkRoute, MAX_REPATH } from '../shared/world/walk-v2.ts';
import { waterAt, bridgeDeckAt } from '../shared/world/water.ts';

const SWIM = 1.3;
const ctxOf = (seed: number) => createHeightContext(seed, 'forest' as never, 2);
const mulberry = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const wetAt = (c: HeightContext, x: number, z: number) => {
  const k = waterAt(c, x, z, SWIM).kind;
  return (k === 'ford' || k === 'deep') && !bridgeDeckAt(c, x, z);
};
/** Every metre of the route; segments that start or end on a wet start/goal point are skipped (snapped ends). */
function wetSamples(c: HeightContext, pts: readonly P2[]): string[] {
  const out: string[] = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    if ((i === 1 && wetAt(c, a.x, a.z)) || (i === pts.length - 1 && wetAt(c, b.x, b.z))) continue;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)));
    for (let s = 0; s <= n; s++) {
      const x = a.x + ((b.x - a.x) * s) / n;
      const z = a.z + ((b.z - a.z) * s) / n;
      if (wetAt(c, x, z)) {
        out.push(`${x.toFixed(1)},${z.toFixed(1)}`);
        break;
      }
    }
  }
  return out;
}
const yieldNow = () => new Promise<void>((r) => setImmediate(r));

describe('world2 W4 — nav grid paths', () => {
  it(
    '200 random start/goal pairs on 5 seeds: every pair reaches or returns an explicit unreachable; no route crosses water off a bridge',
    async () => {
      const reasons = new Set(['start_blocked', 'goal_blocked', 'no_route', 'budget']);
      let ok = 0;
      const wet: string[] = [];
      for (const seed of [1, 2, 3, 4, 5]) {
        const c = ctxOf(seed);
        const rnd = mulberry(seed * 7919);
        for (let k = 0; k < 40; k++) {
          const from = { x: (rnd() * 2 - 1) * 950, z: (rnd() * 2 - 1) * 950 };
          const to = { x: (rnd() * 2 - 1) * 950, z: (rnd() * 2 - 1) * 950 };
          const r = findPath(c, from, to);
          if (r.ok) {
            ok++;
            expect(r.points[0]).toEqual(from);
            const end = r.points[r.points.length - 1]!;
            expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThan(NAV_CELL * 4.5);
            expect(r.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))).toBe(true);
            for (const s of wetSamples(c, r.points)) wet.push(`seed ${seed} pair ${k} @${s}`);
          } else expect(reasons.has(r.reason)).toBe(true);
          if (k % 4 === 3) await yieldNow();
        }
      }
      expect(wet).toEqual([]);
      // the v2 map is one connected land mass apart from water and cliffs: nearly every pair has a route
      expect(ok).toBeGreaterThanOrEqual(190);
    },
    240_000,
  );

  it('a route across a river uses the bridge deck', () => {
    for (const seed of [1, 2]) {
      const c = ctxOf(seed);
      for (const b of c.world2!.bridges.slice(0, 3)) {
        const fx = Math.sin(b.yaw);
        const fz = Math.cos(b.yaw);
        const r = findPath(c, { x: b.x - fx * 30, z: b.z - fz * 30 }, { x: b.x + fx * 30, z: b.z + fz * 30 });
        expect(r.ok, `${seed} ${b.road}`).toBe(true);
        if (!r.ok) continue;
        expect(wetSamples(c, r.points)).toEqual([]);
        let onDeck = false;
        for (let i = 1; i < r.points.length && !onDeck; i++) {
          const a = r.points[i - 1]!;
          const q = r.points[i]!;
          const n = Math.ceil(Math.hypot(q.x - a.x, q.z - a.z));
          for (let s = 0; s <= n; s++) if (bridgeDeckAt(c, a.x + ((q.x - a.x) * s) / n, a.z + ((q.z - a.z) * s) / n)) onDeck = true;
        }
        // the deck is required where the straight crossing is wet (some bridges span a dry or shallow bed)
        if (wetSamples(c, [r.points[0]!, r.points[r.points.length - 1]!]).length) expect(onDeck, `${seed} ${b.road}`).toBe(true);
      }
    }
  });

  it('routes between trail nodes follow the road most of the way', () => {
    const c = ctxOf(1);
    const w = c.world2!;
    const ids = [...w.nodes.keys()];
    let on = 0;
    let all = 0;
    for (let k = 0; k < 6; k++) {
      const a = w.nodes.get(ids[(k * 5) % ids.length]!)!;
      const b = w.nodes.get(ids[(k * 5 + 3) % ids.length]!)!;
      const r = findPath(c, { x: a.x, z: a.z }, { x: b.x, z: b.z });
      if (!r.ok) continue;
      for (let i = 1; i < r.points.length; i++) {
        const p = r.points[i - 1]!;
        const q = r.points[i]!;
        const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 2);
        for (let s = 0; s < n; s++) {
          all++;
          const rd = w.roadAt(p.x + ((q.x - p.x) * s) / n, p.z + ((q.z - p.z) * s) / n);
          if (rd && rd.d < rd.road.halfWidth + 4) on++;
        }
      }
    }
    expect(all).toBeGreaterThan(200);
    expect(on / all).toBeGreaterThan(0.6);
  });

  it('a goal in the deep lake is explicit: goal_blocked or a route to the shore, never into the water', () => {
    const c = ctxOf(1);
    const r = findPath(c, { x: c.camp.x, z: c.camp.z }, { x: c.lake.x, z: c.lake.z });
    if (r.ok) expect(wetSamples(c, r.points)).toEqual([]);
    else {
      expect(['goal_blocked', 'no_route']).toContain(r.reason);
      expect(wetSamples(c, r.partial)).toEqual([]);
    }
  });

  it('a search over budget says so and still hands back a partial route toward the goal', () => {
    const c = ctxOf(2);
    const from = { x: c.camp.x, z: c.camp.z };
    const to = { x: -c.camp.x * 0.5 + 600, z: -c.camp.z * 0.5 - 600 };
    const r = findPath(c, from, to, { maxExpand: 50 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe('budget');
    expect(r.partial.length).toBeGreaterThan(1);
    const end = r.partial[r.partial.length - 1]!;
    expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThan(Math.hypot(from.x - to.x, from.z - to.z));
  });

  it('deterministic: the same query gives the same route', () => {
    const c = ctxOf(3);
    const q = [{ x: 100, z: -200 }, { x: -300, z: 250 }] as const;
    expect(findPath(c, q[0], q[1])).toEqual(findPath(c, q[0], q[1]));
  });
});

describe('world2 W4 — child tap-to-walk follows the route', () => {
  it('a kid taps across a river: the walk goes over the bridge, never through deep water, and arrives', () => {
    const g = createGame({ seed: 1, worldV: 2 } as never);
    const c = createHeightContext(1, g.state.mapId, 2);
    const b = c.world2!.bridges[0]!;
    const fx = Math.sin(b.yaw);
    const fz = Math.cos(b.yaw);
    // start 25 m before the bridge, slightly off the road axis, so a straight line would cut through the river
    const sx = b.x - fx * 25 + fz * 6;
    const sz = b.z - fz * 25 - fx * 6;
    const gx = b.x + fx * 25 + fz * 6;
    const gz = b.z + fz * 25 - fx * 6;
    const p = g.state.player;
    p.position.x = sx;
    p.position.z = sz;
    p.position.y = c.heightAt(sx, sz) + 0.1;
    g.command({ type: 'setChildMode', on: true });
    for (let i = 0; i < 3; i++) g.tick(0.05);
    g.command({ type: 'walkTo', x: gx, z: gz });
    const wt = g.state.walkTarget!;
    expect(wt).toBeTruthy();
    let wetSteps = 0;
    let swim = 0;
    for (let i = 0; i < 1200 && g.state.walkTarget; i++) {
      g.tick(0.05);
      if (wetAt(c, p.position.x, p.position.z)) wetSteps++;
      if (p.swimming) swim++;
    }
    const route = walkRoute(wt);
    expect(route && route.length).toBeGreaterThan(2);
    expect(g.state.walkTarget).toBeNull();
    expect(Math.hypot(p.position.x - gx, p.position.z - gz)).toBeLessThan(2);
    expect(swim).toBe(0);
    expect(wetSteps).toBe(0);
  });

  it('stuck walker repaths a few times, then the walk ends instead of pushing forever', () => {
    const c = ctxOf(1);
    const wt = { x: c.camp.x + 60, z: c.camp.z + 10, t: 0 };
    const pos = { x: c.camp.x, z: c.camp.z };
    let ticks = 0;
    while (wt.t < 1e8 && ticks < 2000) {
      walkPathTick(wt, pos, 0.05, c);
      ticks++;
    }
    expect(wt.t).toBeGreaterThanOrEqual(1e9);
    // first plan + MAX_REPATH repaths, each after ~STUCK_SEC of no progress
    expect(ticks).toBeGreaterThan(MAX_REPATH * 40);
    expect(ticks).toBeLessThan(2000);
  });

  it('W23: v1 tap-to-walk plans too — open ground stays a straight line, the lake is walked round, never through', () => {
    const g = createGame({ seed: 7, mapId: 'moontrail' });
    for (let i = 0; i < 5; i++) g.tick(0.1);
    g.command({ type: 'setChildMode', on: true });
    const p = g.state.player.position;
    g.command({ type: 'walkTo', x: p.x + 9, z: p.z + 6 });
    const wt = g.state.walkTarget!;
    g.tick(0.1);
    const r = walkRoute(wt)!;
    expect(r).not.toBeNull();
    expect(r.length).toBeLessThanOrEqual(3); // open ground: (almost) the straight line
    // across the lake: from one shore to the other, the child never stands in deep water
    const c = createHeightContext(7, 'moontrail', 1);
    const a = Math.atan2(c.camp.x - c.lake.x, c.camp.z - c.lake.z);
    const from = { x: c.lake.x + Math.sin(a) * (c.lakeRadius + 12), z: c.lake.z + Math.cos(a) * (c.lakeRadius + 12) };
    const to = { x: c.lake.x - Math.sin(a) * (c.lakeRadius + 12), z: c.lake.z - Math.cos(a) * (c.lakeRadius + 12) };
    p.x = from.x;
    p.z = from.z;
    p.y = g.heightAt(p.x, p.z);
    g.command({ type: 'walkTo', x: to.x, z: to.z });
    let deep = 0;
    for (let i = 0; i < 2400 && g.state.walkTarget; i++) {
      g.tick(0.1);
      const inLake = Math.hypot(p.x - c.lake.x, p.z - c.lake.z) < c.lakeRadius;
      if (inLake && c.waterLevel - g.heightAt(p.x, p.z) > 0.5) deep++;
    }
    expect(deep).toBe(0);
    expect(Math.hypot(p.x - to.x, p.z - to.z)).toBeLessThan(6);
  }, 60_000);
});
