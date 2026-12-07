/**
 * WORLD WQ4 A2 — roadside sights (shared/world/roadside.ts) on v2 roads: placed beside roads (off the road surface, on dry
 * flat ground), spaced apart and away from villages / dungeons / bridges, the same every time; the waymarker names real
 * villages with road distances no shorter than the straight line; springs and benches both appear; a spring gives water
 * back, a bench stamina; out of reach or riding nothing happens; v1 has none.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { waterAt } from '../shared/world/water.ts';
import { ROADSIDE, roadsideSights } from '../shared/world/roadside.ts';

describe('WQ4 A2 roadside sights', () => {
  it('v2: beside the roads, dry and flat, apart, the same every time; waymarkers name real villages', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    const rs = roadsideSights(c);
    expect(rs.length).toBeGreaterThan(15);
    expect(JSON.stringify(roadsideSights(createHeightContext(7, 'moontrail', 2)))).toBe(JSON.stringify(rs));
    const w = c.world2!;
    const villages = new Map(w.villages.map((v) => [(v as { id: string }).id, v as { x: number; z: number }]));
    expect(new Set(rs.map((s) => s.kind))).toEqual(new Set(['spring', 'bench']));
    for (const s of rs) {
      expect(waterAt(c, s.x, s.z, 1.3).kind).toBe('dry');
      expect((w.roadAt(s.x, s.z)?.w ?? 0)).toBeLessThan(0.2);
      // close to a road (a few metres off it)
      let near = Infinity;
      for (let a = 0; a < 16; a++) for (const r of [3, 5, 7, 9, 11]) if ((w.roadAt(s.x + Math.sin(a * 0.39) * r, s.z + Math.cos(a * 0.39) * r)?.w ?? 0) > 0.6) near = Math.min(near, r);
      expect(near).toBeLessThanOrEqual(11);
      for (const q of rs) if (q !== s) expect(Math.hypot(q.x - s.x, q.z - s.z)).toBeGreaterThanOrEqual(ROADSIDE.clearM - 0.01);
      for (const v of villages.values()) expect(Math.hypot(v.x - s.x, v.z - s.z)).toBeGreaterThanOrEqual(ROADSIDE.clearM - 12);
      const ways = s.ways.filter(Boolean) as { village: string; m: number }[];
      expect(ways.length).toBeGreaterThan(0);
      for (const wy of ways) {
        const v = villages.get(wy.village)!;
        expect(v).toBeTruthy();
        expect(wy.m).toBeGreaterThanOrEqual(Math.hypot(v.x - s.x, v.z - s.z) - 15);
      }
    }
  });

  it('v1 has none', () => {
    expect(roadsideSights(createHeightContext(1, 'moontrail', 1))).toEqual([]);
  });

  it('a spring gives water back, a bench stamina; out of reach or riding nothing happens', () => {
    const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.2);
    const rs = roadsideSights(createHeightContext(7, 'moontrail', 2));
    const spring = rs.find((s) => s.kind === 'spring')!;
    const bench = rs.find((s) => s.kind === 'bench')!;
    const p = g.state.player.position;
    const v = g.state.vitals;
    p.x = spring.x + 60;
    p.z = spring.z;
    expect(g.command({ type: 'roadsideUse' })).toBe(false);
    p.x = spring.x + 1;
    p.z = spring.z;
    v.thirst = 10;
    expect(g.command({ type: 'roadsideUse' })).toBe(true);
    expect(v.thirst).toBe(10 + ROADSIDE.springThirst);
    p.x = bench.x;
    p.z = bench.z + 1;
    v.stamina = 3;
    g.state.player.mounted = true;
    expect(g.command({ type: 'roadsideUse' })).toBe(false);
    g.state.player.mounted = false;
    expect(g.command({ type: 'roadsideUse' })).toBe(true);
    expect(v.stamina).toBe(v.maxStamina);
    expect(g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []))).toEqual(expect.arrayContaining(['toast.roadside_drink', 'toast.roadside_rest']));
  });
});
