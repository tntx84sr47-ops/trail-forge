import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { createGame } from '../shared/create-game.ts';
import { WORLD_MAP, WORLD2_PLAY_HALF, createWorld2Model, maxGrade, keepsWater, RIVER_STEP, type World2Model } from '../shared/world/index.ts';
import { BALANCE } from '../shared/balance.ts';

const ctx = createHeightContext(42, 'moontrail', 2);
const w = ctx.world2 as World2Model;
const lakeR = ctx.lakeRadius;
const nearBridge = (x: number, z: number, r = 9) => w.bridges.some((b) => Math.hypot(b.x - x, b.z - z) < r + b.length / 2);
const inLake = (x: number, z: number) => Math.hypot(x - ctx.lake.x, z - ctx.lake.z) < lakeR;
const wet = (x: number, z: number) => {
  const rv = w.riverAt(x, z);
  return inLake(x, z) || (!!rv && rv.depth > 0);
};

describe('world v2 model (T-36 A1)', () => {
  it('exists only for v2; v1 terrain has no model', () => {
    expect(createHeightContext(42, 'moontrail', 1).world2).toBeUndefined();
    expect(w).toBeDefined();
    expect(w.roads.length).toBe(WORLD_MAP.trailGraph.edges.length);
    expect(w.rivers.length).toBe(WORLD_MAP.rivers.length);
  });

  it('is deterministic per seed and differs between seeds', () => {
    const again = createWorld2Model(42, { baseHeightAt: w.baseHeightAt, lake: ctx.lake, lakeRadius: lakeR, waterLevel: ctx.waterLevel, stream: undefined });
    const twice = createWorld2Model(42, { baseHeightAt: w.baseHeightAt, lake: ctx.lake, lakeRadius: lakeR, waterLevel: ctx.waterLevel, stream: undefined });
    expect(JSON.stringify(again.roads)).toBe(JSON.stringify(twice.roads));
    expect(JSON.stringify(again.rivers)).toBe(JSON.stringify(twice.rivers));
    const other = createHeightContext(43, 'moontrail', 2).world2!;
    expect(JSON.stringify(other.roads.map((r) => r.pts.map((p) => [p.x, p.z])))).not.toBe(JSON.stringify(w.roads.map((r) => r.pts.map((p) => [p.x, p.z]))));
    const probe = [[0, 0], [300, 200], [-600, -500], [700, 600], [-900, 900]];
    for (const [x, z] of probe) expect(createHeightContext(42, 'moontrail', 2).heightAt(x!, z!)).toBe(ctx.heightAt(x!, z!));
  });

  it('keeps the legacy anchors: camp (0,0), lake (180,-120) r 92, water below the camp', () => {
    expect([ctx.camp.x, ctx.camp.z]).toEqual([0, 0]);
    expect([ctx.lake.x, ctx.lake.z, lakeR]).toEqual([180, -120, 92]);
    expect(ctx.waterLevel).toBeLessThan(ctx.camp.y - 2);
    expect(Math.abs(ctx.heightAt(0, 0) - ctx.camp.y)).toBeLessThan(0.05);
  });

  it('regions: polygon lookup by (x, z), buffer falls back to the nearest region', () => {
    for (const r of WORLD_MAP.regions) {
      const hit = w.regionAt(r.centre[0], r.centre[1]);
      expect(hit.id).toBe(r.id);
      expect(hit.inside).toBe(true);
    }
    for (const v of WORLD_MAP.villages) expect(w.regionAt(v.centre[0], v.centre[1]).id).toBe(v.region);
    expect(w.regionAt(810, 345).mapId).toBe('florida');
    const buffer = w.regionAt(-900, 900);
    expect(buffer.inside).toBe(false);
    expect(buffer.id).toBe('meadow');
    expect(w.overlayAt(0, 0)).toBe('crossroads');
    expect(w.overlayAt(-75, 540)).toBe('heart');
  });

  it('every POI, dungeon entrance and surface lantern is on dry land and reachable from the camp by the trail graph', () => {
    const swim = BALANCE.swim.swimDepth;
    const surfaceLanterns = w.lanterns.filter((l) => !l.space && l.id !== 'crossroads');
    // Il (in the lake) and the ch1 bridge are placed by computeStorySites at runtime, not by the map.
    const sites = [...w.poi.filter((p) => !p.dynamicAnchor), ...w.dungeons, ...surfaceLanterns];
    expect(sites.length).toBeGreaterThan(60);
    for (const p of sites) {
      expect(wet(p.x, p.z), `${p.id} is in water`).toBe(false);
      expect(ctx.heightAt(p.x, p.z), `${p.id} below the lake surface`).toBeGreaterThan(ctx.waterLevel);
      // nearest road point
      let best = { d: Infinity, x: 0, z: 0, road: w.roads[0]! };
      for (const r of w.roads) for (const q of r.pts) {
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < best.d) best = { d, x: q.x, z: q.z, road: r };
      }
      expect(best.d, `${p.id} far from any trail`).toBeLessThan(170);
      // straight approach from the trail: no lake, no water deeper than wading, no cliff
      const n = Math.max(1, Math.ceil(best.d / 3));
      let prevY = ctx.heightAt(best.x, best.z);
      for (let i = 1; i <= n; i++) {
        const x = best.x + ((p.x - best.x) * i) / n;
        const z = best.z + ((p.z - best.z) * i) / n;
        expect(inLake(x, z), `${p.id} approach crosses the lake`).toBe(false);
        const rv = w.riverAt(x, z);
        expect(!!rv && rv.depth > swim, `${p.id} approach needs swimming`).toBe(false);
        const y = ctx.heightAt(x, z);
        if (best.d > 0.5) expect(Math.abs(y - prevY) / (best.d / n), `${p.id} approach is a cliff`).toBeLessThan(1.2);
        prevY = y;
      }
      expect(w.path('camp', best.road.a), `${p.id} trail not connected to the camp`).not.toBeNull();
    }
  });

  it('the trail graph is connected from the camp, also with story gates closed except the late sink return', () => {
    for (const id of w.nodes.keys()) {
      expect(w.path('camp', id), id).not.toBeNull();
      expect(w.path('camp', id, { openGates: false }) ?? (id === 'shore_south' ? 'gated' : null), id).not.toBeNull();
    }
  });

  it('rivers are continuous channels: dense samples, surface never rises, they reach their outlet, wading depth only', () => {
    for (const r of w.rivers) {
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1]!;
        const b = r.pts[i]!;
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(RIVER_STEP * 2);
        expect(b.surface).toBeLessThanOrEqual(a.surface + 1e-9);
      }
      let wetN = 0;
      for (const p of r.pts) {
        const depth = p.surface - ctx.heightAt(p.x, p.z);
        if (nearBridge(p.x, p.z)) continue;
        if (w.pool && Math.hypot(p.x - w.pool.x, p.z - w.pool.z) < w.pool.r) {
          expect(depth, 'W56 the one swim pool').toBeLessThan(w.pool.depth + 0.05); // W56: the only place deeper than wading
          wetN++;
          continue;
        }
        expect(depth, `${r.id} dry at ${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeGreaterThan(0.2);
        expect(depth, `${r.id} too deep`).toBeLessThan(BALANCE.swim.swimDepth);
        wetN++;
      }
      expect(wetN / r.pts.length).toBeGreaterThan(0.8);
      const end = r.pts[r.pts.length - 1]!;
      if (r.outlet === 'lake') {
        expect(Math.abs(Math.hypot(end.x - ctx.lake.x, end.z - ctx.lake.z) - lakeR)).toBeLessThan(6);
        expect(end.surface).toBeCloseTo(ctx.waterLevel, 6);
      } else if (r.outlet === 'sea') {
        const start = r.pts[0]!;
        expect(Math.abs(Math.hypot(start.x - ctx.lake.x, start.z - ctx.lake.z) - lakeR)).toBeLessThan(6);
        expect(start.surface).toBeCloseTo(ctx.waterLevel, 6);
        expect(end.surface).toBeLessThan(ctx.waterLevel);
      } else {
        const parent = w.rivers.find((q) => q.id === r.outlet)!;
        const near = parent.pts.reduce((m, q) => Math.min(m, Math.hypot(q.x - end.x, q.z - end.z)), Infinity);
        expect(near).toBeLessThan(parent.width);
        const ps = parent.pts.reduce((m, q) => (Math.hypot(q.x - end.x, q.z - end.z) < Math.hypot(m.x - end.x, m.z - end.z) ? q : m));
        expect(end.surface).toBeGreaterThanOrEqual(ps.surface - 1e-9);
      }
    }
  });

  it('the ch1 story crossing keeps its water; other crossings are filled bridges', () => {
    const story = w.bridges.filter((b) => keepsWater(b.surface));
    expect(story.length).toBe(1);
    const b = story[0]!;
    const rv = w.riverAt(b.x, b.z)!;
    expect(rv.depth).toBeGreaterThan(0.2);
    // the story's own bridge site (computed in-game from the final ground) spans that water
    const sites = createGame({ seed: 42, worldV: 2 }).state.story!.sites;
    expect(w.riverAt(sites.bridge.x, sites.bridge.z)!.depth).toBeGreaterThan(0.2);
    expect(Math.hypot(sites.bridge.x - b.x, sites.bridge.z - b.z)).toBeLessThan(12);
    for (const f of w.bridges.filter((x) => !keepsWater(x.surface))) {
      expect(Math.abs(ctx.heightAt(f.x, f.z) - f.y)).toBeLessThan(0.05);
      const rf = w.riverAt(f.x, f.z)!;
      expect(f.y).toBeGreaterThan(rf.surface + 0.4);
    }
  });

  it('villages stand on dry ground, outside rivers and the lake', () => {
    for (const v of w.villages) {
      for (let r = 0; r <= v.radius; r += 4) {
        for (let a = 0; a < Math.PI * 2; a += 0.25) {
          const x = v.x + Math.cos(a) * r;
          const z = v.z + Math.sin(a) * r;
          expect(wet(x, z), `${v.id} wet at ${x.toFixed(0)},${z.toFixed(0)}`).toBe(false);
          expect(ctx.heightAt(x, z)).toBeGreaterThan(ctx.waterLevel + 0.3);
        }
      }
    }
  });

  it('road grade is limited and the ground follows the road surface', () => {
    for (const r of w.roads) {
      const g = maxGrade(r.surface);
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1]!;
        const b = r.pts[i]!;
        expect(Math.abs(b.y - a.y) / (b.s - a.s), r.id).toBeLessThanOrEqual(g + 1e-6);
      }
      for (const p of r.pts) {
        if (keepsWater(r.surface) && nearBridge(p.x, p.z, 4)) continue;
        expect(Math.abs(ctx.heightAt(p.x, p.z) - p.y), `${r.id} ground off the road`).toBeLessThan(0.08);
        expect(inLake(p.x, p.z), `${r.id} through the lake`).toBe(false);
      }
    }
    // ground material on a road is its surface
    const r0 = w.roads.find((r) => r.surface === 'gravel')!;
    const mid = r0.pts[Math.floor(r0.pts.length / 2)]!;
    expect(w.groundAt(mid.x, mid.z)).toBe('gravel');
  });

  it('exports authored anchors: 15 boss arena positions, safe zones, spawn zones, 8 dungeons, 7 lanterns', () => {
    expect(w.bossArenas.length).toBe(15);
    expect(w.dungeons.length).toBe(8);
    expect(w.lanterns.length).toBe(7);
    expect(w.safeZones.find((s) => s.id === 'camp')?.radius).toBe(28);
    expect(w.isSafe(0, 0)).toBe(true);
    expect(w.isSafe(-720, -640)).toBe(false);
    expect(w.spawnZones.length).toBe(WORLD_MAP.spawnZones.length);
  });

  it('edge to edge along the trails takes 9-11 minutes at the walking speed of the game rules (unloaded)', () => {
    const route = w.path('west_edge', 'east_edge')!;
    expect(route).not.toBeNull();
    const g = createGame({ seed: 42, worldV: 2 });
    const p = g.state.player;
    const start = route.points[0]!;
    p.position.x = start.x;
    p.position.z = start.z;
    p.position.y = g.heightAt(start.x, start.z) + 0.1;
    g.state.panel = null as never;
    // Base walking pace: an empty pack (the starter kit is heavier than the carry limit -> 0.7 load floor, ITEMS lane).
    g.state.inventory = [];
    const dt = 0.05;
    let t = 0;
    let k = 1;
    while (k < route.points.length && t < 20 * 60) {
      const tgt = route.points[k]!;
      const dx = tgt.x - p.position.x;
      const dz = tgt.z - p.position.z;
      if (Math.hypot(dx, dz) < 1.2) {
        k++;
        continue;
      }
      g.command({ type: 'look', yaw: Math.atan2(dx, dz), pitch: 0 });
      g.command({ type: 'move', x: 0, z: 1 });
      // keep the walker fed and rested: the test measures pace, not survival
      g.state.vitals.hunger = g.state.vitals.thirst = 100;
      g.playerTick(dt);
      t += dt;
    }
    const end = route.points[route.points.length - 1]!;
    expect(Math.hypot(p.position.x - end.x, p.position.z - end.z)).toBeLessThan(3);
    expect(Math.abs(end.x)).toBeGreaterThan(900);
    expect(Math.abs(start.x)).toBeGreaterThan(900);
    expect(WORLD2_PLAY_HALF).toBeGreaterThan(Math.abs(end.x));
    const minutes = t / 60;
    expect(minutes).toBeGreaterThan(9);
    expect(minutes).toBeLessThan(11);
  });

  it('a negative or zero dt (first client frame) never launches the player on v2', () => {
    const g = createGame({ seed: 42, worldV: 2 });
    const y0 = g.state.player.position.y;
    g.tick(-6);
    g.tick(0);
    expect(g.state.player.velocity.y).toBe(0);
    g.tick(0.05);
    expect(g.state.player.position.y).toBeLessThan(y0 + 0.01);
  });
});
