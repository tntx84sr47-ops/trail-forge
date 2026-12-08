import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { mapHalf, mapTapToWorld, mapWalkAllowed, MAP_WALK_MIN } from '../shared/world/map-walk.ts';

/** WORLD W22 (S-415d853): child mode — tap the world map, the child walks there along the planned route. */
describe('W22 map tap → walk (child mode, world v2)', () => {
  const b = { minX: -500, maxX: 500, minZ: -400, maxZ: 450 };

  it('a tap converts back to the world point the map drew there (inverse of map-v2 geometry)', () => {
    const side = 412;
    const half = mapHalf(b);
    const k = side / (2 * half);
    for (const [x, z] of [[0, 0], [120, -80], [-300, 200], [499, 449]] as const) {
      const t = mapTapToWorld(b, side, (x + half) * k, (z + half) * k)!;
      expect(t.x).toBeCloseTo(x, 6);
      expect(t.z).toBeCloseTo(z, 6);
    }
    expect(mapTapToWorld(b, side, -1, 10)).toBeNull();
    expect(mapTapToWorld(b, side, 10, side + 1)).toBeNull();
    // the frame corner past the play bounds clamps to them (never walks off the world)
    const c = mapTapToWorld(b, side, 0, 0)!;
    expect(c.z).toBe(b.minZ);
  });

  it('only a child walks (v1 and v2 since W23), and only to a real distance', () => {
    const p = { x: 0, z: 0 };
    expect(mapWalkAllowed({ childMode: true, worldV: 2 }, p, { x: 40, z: 0 })).toBe(true);
    expect(mapWalkAllowed({ childMode: false, worldV: 2 }, p, { x: 40, z: 0 })).toBe(false);
    expect(mapWalkAllowed({ childMode: true, worldV: 1 }, p, { x: 40, z: 0 })).toBe(true);
    expect(mapWalkAllowed({ childMode: true, worldV: 2 }, p, { x: MAP_WALK_MIN - 0.5, z: 0 })).toBe(false);
  });

  it('a map tap on a far village walks the child all the way there (no 25 s timeout cut)', () => {
    const g = createGame({ seed: 42, worldV: 2 });
    for (let i = 0; i < 5; i++) g.tick(0.1);
    expect(g.state.worldV).toBe(2);
    g.command({ type: 'setChildMode', on: true });
    const v = g.state.villages.find((x) => x.id === 'meadow')!;
    const p = g.state.player.position;
    const d0 = Math.hypot(v.center.x - p.x, v.center.z - p.z);
    expect(d0).toBeGreaterThan(200);
    g.command({ type: 'walkTo', x: v.center.x, z: v.center.z });
    let ticks = 0;
    while (g.state.walkTarget && ticks < 6000) {
      g.tick(0.1);
      ticks++;
    }
    const d1 = Math.hypot(v.center.x - g.state.player.position.x, v.center.z - g.state.player.position.z);
    expect(d1).toBeLessThan(8);
    expect(ticks * 0.1).toBeGreaterThan(25); // longer than the K5 loop's 25 s limit: progress kept it alive
  }, 120_000);
});

describe('W23 v1 child map view', () => {
  it('frames the villages, camp and lake with a margin; a tap converts back exactly', async () => {
    const { frameView, viewTapToWorld } = await import('../shared/world/map-walk.ts');
    const v = frameView([{ x: 0, z: 0, r: 10 }, { x: 180, z: -120, r: 92 }, { x: -60, z: 40, r: 20 }]);
    expect(v.half).toBeGreaterThan(160);
    for (const p of [[0, 0], [180, -120], [-60, 40]] as const) {
      expect(Math.abs(p[0] - v.cx)).toBeLessThan(v.half);
      expect(Math.abs(p[1] - v.cz)).toBeLessThan(v.half);
    }
    const side = 400;
    const k = side / (2 * v.half);
    const t = viewTapToWorld(v, side, (100 - v.cx + v.half) * k, (-50 - v.cz + v.half) * k)!;
    expect(t.x).toBeCloseTo(100, 6);
    expect(t.z).toBeCloseTo(-50, 6);
    // never past the play square
    const e = frameView([{ x: 790, z: 790, r: 5 }]);
    expect(e.cx + e.half).toBeLessThanOrEqual(800);
    expect(frameView([]).half).toBe(800);
  });
});

describe('W28 (S-806503e) the horse carries the child along the same route', () => {
  it('a mounted child rides the routed walk (v1, across the lake: round it, never through deep water) and stays mounted', async () => {
    const { createHeightContext } = await import('../shared/terrain.ts');
    const g = createGame({ seed: 7, mapId: 'moontrail' });
    for (let i = 0; i < 5; i++) g.tick(0.1);
    const s = g.state as any;
    const c = createHeightContext(7, 'moontrail', 1);
    const a = Math.atan2(c.camp.x - c.lake.x, c.camp.z - c.lake.z);
    const from = { x: c.lake.x + Math.sin(a) * (c.lakeRadius + 12), z: c.lake.z + Math.cos(a) * (c.lakeRadius + 12) };
    const to = { x: c.lake.x - Math.sin(a) * (c.lakeRadius + 12), z: c.lake.z - Math.cos(a) * (c.lakeRadius + 12) };
    const p = s.player.position;
    p.x = from.x;
    p.z = from.z;
    p.y = g.heightAt(p.x, p.z);
    const h = s.horses[0];
    Object.assign(h, { tamed: true, owner: s.activeId, summoned: true, x: p.x + 1, z: p.z });
    g.command({ type: 'setChildMode', on: true });
    g.command({ type: 'mount' });
    expect(s.player.mounted).toBe(true);
    g.command({ type: 'walkTo', x: to.x, z: to.z });
    expect(s.walkTarget).not.toBeNull();
    let deep = 0;
    let ticks = 0;
    while (s.walkTarget && ticks < 2400) {
      g.tick(0.1);
      ticks++;
      if (Math.hypot(p.x - c.lake.x, p.z - c.lake.z) < c.lakeRadius && c.waterLevel - g.heightAt(p.x, p.z) > 0.5) deep++;
    }
    expect(deep).toBe(0);
    expect(Math.hypot(p.x - to.x, p.z - to.z)).toBeLessThan(6);
    expect(s.player.mounted).toBe(true);
  }, 60_000);
});
