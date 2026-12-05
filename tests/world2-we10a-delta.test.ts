import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import {
  bakeProject,
  decodeTile,
  deltaAt,
  DELTA_POSTS,
  emptyDelta,
  encodeTile,
  footprintProtection,
  withTerrainDelta,
  type Footprint,
  type ProtectWorld,
  sanitizeDelta,
  DELTA_MAX_TILES,
} from '../shared/world/terrain-delta.ts';

const c = createHeightContext(42, 'moontrail', 2);
const base = c.heightAt;
const world: ProtectWorld = { model: c.world2!, heightAt: base, waterLevel: c.waterLevel, lake: c.lake, lakeRadius: c.lakeRadius, camp: c.camp };

/** First free terrace site found by the WE10 feasibility scan rules (deterministic search). */
function freeSite(len = 20, wid = 8): Footprint {
  for (let x = -600; x <= 600; x += 40)
    for (let z = -600; z <= 600; z += 40) {
      const p: Footprint = { x, z, yaw: 0.3, length: len, width: wid, startY: base(x + 3, z + 9), grade: 0, crossfall: 0 };
      if (!footprintProtection(p, world)) return p;
    }
  throw new Error('no free site');
}

describe('WE10a terrain delta tiles', () => {
  it('no delta = exactly the base (same function, same numbers)', () => {
    expect(withTerrainDelta(base, null)).toBe(base);
    expect(withTerrainDelta(base, emptyDelta())).toBe(base);
    const d = emptyDelta();
    for (let k = 0; k < 500; k++) expect(deltaAt(d, k * 3.7 - 900, 800 - k * 2.9)).toBe(0);
  });

  it('tile encoding round-trips and rejects malformed tiles', () => {
    const t = new Int16Array(DELTA_POSTS * DELTA_POSTS);
    for (let k = 0; k < t.length; k++) t[k] = ((k * 7919) % 65535) - 32767;
    const s = encodeTile(t);
    expect(Array.from(decodeTile(s)!)).toEqual(Array.from(t));
    expect(decodeTile(s.slice(1))).toBeNull();
    expect(decodeTile(s.replace(/A/, '*'))).toBeNull();
    expect(decodeTile(42)).toBeNull();
  });

  it('a terrace is level inside, untouched outside the blend band, smooth at the edge, deterministic', () => {
    const p = freeSite();
    const r = bakeProject(base, emptyDelta(), p, 2);
    const r2 = bakeProject(base, emptyDelta(), p, 2);
    expect(r2.delta).toEqual(r.delta); // same input, same bytes
    expect(r.delta.rev).toBe(1);
    expect(r.tiles.length).toBeGreaterThan(0);
    const h = withTerrainDelta(base, r.delta);
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const ax = Math.cos(p.yaw);
    const az = -Math.sin(p.yaw);
    let maxIn = 0;
    for (let s = 1; s < p.length - 1; s += 0.5)
      for (let t = -p.width / 2 + 1; t < p.width / 2 - 1; t += 0.5) maxIn = Math.max(maxIn, Math.abs(h(p.x + fx * s + ax * t, p.z + fz * s + az * t) - p.startY));
    expect(maxIn).toBeLessThan(0.08); // bilinear between 1 m posts over curved base: a few cm
    // beyond footprint + blend + one post diagonal (bilinear reach, 1.5 m): exactly the base
    for (let k = 0; k < 200; k++) {
      const s = -6 + (k % 20) * 1.7;
      const t = p.width / 2 + 3.5 + (k % 7);
      const x = p.x + fx * s + ax * t;
      const z = p.z + fz * s + az * t;
      expect(h(x, z)).toBe(base(x, z));
    }
    // across the edge, posts step no more than the steeper of the plane mismatch spread over the blend
    let step = 0;
    for (let t = p.width / 2 - 1; t < p.width / 2 + 3; t += 0.25) {
      const a = h(p.x + fx * 10 + ax * t, p.z + fz * 10 + az * t);
      const b = h(p.x + fx * 10 + ax * (t + 0.25), p.z + fz * 10 + az * (t + 0.25));
      step = Math.max(step, Math.abs(b - a));
    }
    expect(step).toBeLessThan(0.5);
    expect(r.cut + r.fill).toBeGreaterThan(0);
  });

  it('shared tile border posts stay equal (no crack between tiles), all-zero tiles are dropped', () => {
    // a footprint straddling a tile corner
    const p = { ...freeSite(), length: 30, width: 20 };
    const r = bakeProject(base, emptyDelta(), p, 2);
    const keys = Object.keys(r.delta.tiles);
    for (const k of keys) {
      const [tx, tz] = k.split(',').map(Number) as [number, number];
      const a = decodeTile(r.delta.tiles[k])!;
      const right = r.delta.tiles[`${tx + 1},${tz}`];
      if (right) {
        const b = decodeTile(right)!;
        for (let j = 0; j < DELTA_POSTS; j++) expect(b[j * DELTA_POSTS]).toBe(a[j * DELTA_POSTS + DELTA_POSTS - 1]);
      }
      const up = r.delta.tiles[`${tx},${tz + 1}`];
      if (up) {
        const b = decodeTile(up)!;
        for (let i = 0; i < DELTA_POSTS; i++) expect(b[i]).toBe(a[(DELTA_POSTS - 1) * DELTA_POSTS + i]);
      }
      expect(a.some((v) => v !== 0)).toBe(true);
    }
    // undoing to the base ground (a project levelling back to base is not a plane, so check the drop rule directly)
    const zero = bakeProject(base, emptyDelta(), { ...p, startY: 0, length: 0.0001, width: 0.0001 }, 0.0001);
    expect(Object.keys(zero.delta.tiles).length).toBeLessThanOrEqual(1);
  });

  it('projects stack on the current ground; a flat raise moves area x height of earth', () => {
    const p = freeSite(8, 6);
    const first = bakeProject(base, emptyDelta(), p, 2);
    const raised = { ...p, startY: p.startY + 0.5 };
    const second = bakeProject(base, first.delta, raised, 2);
    expect(second.delta.rev).toBe(2);
    const h = withTerrainDelta(base, second.delta);
    const cx = p.x + Math.sin(p.yaw) * 4;
    const cz = p.z + Math.cos(p.yaw) * 4;
    expect(h(cx, cz)).toBeCloseTo(p.startY + 0.5, 1);
    // the second project only added the 0.5 m layer: about 8 x 6 x 0.5 = 24 m^3 inside, plus the blend ring
    expect(second.fill).toBeGreaterThan(20);
    expect(second.fill).toBeLessThan(60); // + the blend ring (on a slope the ring also cuts the high side down)
  });

  it('protection tests the whole polygon: roads, rivers, villages, waterline, small circles between samples', () => {
    const free = freeSite();
    expect(footprintProtection(free, world)).toBeNull();
    const road = c.world2!.roads[0]!;
    const rp = road.pts[Math.floor(road.pts.length / 2)]!;
    expect(footprintProtection({ ...free, x: rp.x - 3, z: rp.z - 3 }, world)).toBe('road');
    const v = c.world2!.villages[0]!;
    expect(footprintProtection({ ...free, x: v.x, z: v.z }, world)).not.toBeNull();
    expect(footprintProtection({ ...free, x: c.lake.x, z: c.lake.z }, world)).toBe('lake');
    expect(footprintProtection({ ...free, x: 985, z: 0 }, world)).toBe('outside');
    // a 0.4 m circle (a stump, a chest) in the middle of the footprint, between any 1 m sample posts
    const mid = { x: free.x + Math.sin(free.yaw) * 10.37 + Math.cos(free.yaw) * 0.41, z: free.z + Math.cos(free.yaw) * 10.37 - Math.sin(free.yaw) * 0.41 };
    expect(footprintProtection(free, world, 2, [{ ...mid, r: 0.4, why: 'build' }])).toBe('build');
    // a river crossing
    const river = c.world2!.rivers[0]!;
    const q = river.pts[Math.floor(river.pts.length / 2)]!;
    expect(['river', 'waterline', 'road', 'bridge', 'lake']).toContain(footprintProtection({ ...free, x: q.x - 5, z: q.z - 2 }, world));
  });
});

describe('WE10b sanitizeDelta (save / frame input)', () => {
  it('keeps a good delta, drops bad tiles, refuses bad envelopes, never throws', () => {
    const p = freeSite();
    const d = bakeProject(base, emptyDelta(), p, 2).delta;
    expect(sanitizeDelta(JSON.parse(JSON.stringify(d)))).toEqual(d);
    const good = Object.values(d.tiles)[0]!;
    const dirty = { ...d, tiles: { ...d.tiles, 'x,1': good, '999,0': good, '1,2': 'AAAA', '3,4': 7, '-0,5': good } };
    const clean = sanitizeDelta(dirty)!;
    expect(Object.keys(clean.tiles).sort()).toEqual([...Object.keys(d.tiles), '0,5'].sort());
    for (const bad of [null, 1, 'x', [], { ...d, v: 2 }, { ...d, base: 1 }, { ...d, rev: -1 }, { ...d, rev: 1.5 }, { ...d, tiles: [] }, { ...d, tiles: null }])
      expect(sanitizeDelta(bad)).toBeNull();
    const huge: Record<string, string> = {};
    for (let k = 0; k <= DELTA_MAX_TILES; k++) huge[`${k % 60},${Math.floor(k / 60)}`] = good;
    expect(sanitizeDelta({ ...d, tiles: huge })).toBeNull();
  });
});
