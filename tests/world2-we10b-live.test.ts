import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { findPath, navPassable } from '../shared/world/path.ts';
import { bakeProject, emptyDelta, footprintProtection, withTerrainDelta, type Footprint, type ProtectWorld } from '../shared/world/terrain-delta.ts';
import { changedTiles, createLiveTerrain, regroundInTiles, tileRect } from '../shared/world/terrain-live.ts';
import { SampleCache } from '../client/src/render/world2/terrain-graded.ts';

const c = createHeightContext(42, 'moontrail', 2);
const base = c.heightAt;
const world: ProtectWorld = { model: c.world2!, heightAt: base, waterLevel: c.waterLevel, lake: c.lake, lakeRadius: c.lakeRadius, camp: c.camp };

function freeSite(len = 20, wid = 8): Footprint {
  for (let x = -600; x <= 600; x += 40)
    for (let z = -600; z <= 600; z += 40) {
      const p: Footprint = { x, z, yaw: 0.3, length: len, width: wid, startY: base(x + 3, z + 9), grade: 0, crossfall: 0 };
      if (!footprintProtection(p, world)) return p;
    }
  throw new Error('no free site');
}

describe('WE10b live terrain (pure, not wired)', () => {
  it('no delta: exactly the base numbers, base context untouched; heightAt is one stable function', () => {
    const live = createLiveTerrain(c, null);
    for (let k = 0; k < 300; k++) expect(live.ctx.heightAt(k * 6.1 - 900, 870 - k * 5.3)).toBe(base(k * 6.1 - 900, 870 - k * 5.3));
    const e = createLiveTerrain(c, emptyDelta());
    expect(e.ctx.heightAt(12.5, -40.25)).toBe(base(12.5, -40.25));
    const held = live.ctx.heightAt; // e.g. game.heightAt captured before a commit
    const pp = freeSite();
    live.apply(bakeProject(base, emptyDelta(), { ...pp, startY: pp.startY + 2 }).delta);
    expect(live.ctx.heightAt).toBe(held);
    expect(held(pp.x + Math.sin(pp.yaw) * 5, pp.z + Math.cos(pp.yaw) * 5)).toBeCloseTo(pp.startY + 2, 1);
    expect(live.ctx).not.toBe(c);
    expect(live.ctx.world2).toBe(c.world2);
    // a v1 context never takes a delta
    const v1 = createHeightContext(42, 'moontrail', 1);
    const p = freeSite();
    const d = bakeProject(base, emptyDelta(), p).delta;
    const l1 = createLiveTerrain(v1, d);
    expect(l1.ctx.heightAt(p.x + 3, p.z + 3)).toBe(v1.heightAt(p.x + 3, p.z + 3));
    expect(l1.apply(d)).toBeNull();
  });

  it('compiled reads equal withTerrainDelta exactly, on tile borders and negative coordinates too', () => {
    const p = { ...freeSite(), length: 30, width: 20, startY: freeSite().startY + 1.3 };
    const d = bakeProject(base, emptyDelta(), p).delta;
    const ref = withTerrainDelta(base, d);
    const live = createLiveTerrain(c, d);
    expect(c.heightAt).toBe(base); // still the memoised base
    for (let k = 0; k < 4000; k++) {
      const x = p.x - 20 + (k % 80) * 0.75;
      const z = p.z - 20 + Math.floor(k / 80) * 1.0;
      expect(live.ctx.heightAt(x, z)).toBe(ref(x, z));
    }
    for (const k of Object.keys(d.tiles)) {
      const r = tileRect(k);
      for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z1], [r.x0, r.z1 - 0.001], [(r.x0 + r.x1) / 2, r.z0]] as const) expect(live.ctx.heightAt(x, z)).toBe(ref(x, z));
    }
  });

  it('apply: only newer revs, returns exactly the changed tiles', () => {
    const p = freeSite(8, 6);
    const a = bakeProject(base, emptyDelta(), p).delta;
    const b = bakeProject(base, a, { ...p, x: p.x + 40, startY: base(p.x + 43, p.z + 9) }).delta;
    const live = createLiveTerrain(c, null);
    expect(live.apply(a)).toEqual(Object.keys(a.tiles).sort());
    expect(live.apply(a)).toBeNull(); // replayed frame
    expect(live.apply({ ...b, rev: 1 })).toBeNull(); // stale rev
    expect(live.apply({ ...b, base: 1 as 2 })).toBeNull();
    expect(live.apply(b)).toEqual(changedTiles(a, b));
    expect(live.delta).toBe(b);
    expect(changedTiles(a, b).every((k) => a.tiles[k] !== b.tiles[k])).toBe(true);
  });

  it('load: a whole save replaces the delta whatever its rev (older copy, none at all), v1 deltas never', () => {
    const p = freeSite(8, 6);
    const a = bakeProject(base, emptyDelta(), p).delta;
    const b = bakeProject(base, a, { ...p, x: p.x + 40, startY: base(p.x + 43, p.z + 9) }).delta;
    const live = createLiveTerrain(c, null);
    live.apply(b);
    const ref = withTerrainDelta(base, a);
    expect(live.load(a)).toEqual(changedTiles(b, a)); // an older copy of the world: back to rev 1
    expect(live.delta).toBe(a);
    for (let k = 0; k < 200; k++) {
      const x = p.x - 10 + (k % 20) * 3.1;
      const z = p.z - 10 + Math.floor(k / 20) * 3.3;
      expect(live.ctx.heightAt(x, z)).toBe(ref(x, z));
    }
    expect(live.load(null)).toEqual(Object.keys(a.tiles).sort());
    expect(live.delta).toBeNull();
    expect(live.ctx.heightAt(p.x + 3, p.z + 3)).toBe(base(p.x + 3, p.z + 3));
    expect(live.load({ ...a, base: 1 as 2 })).toEqual([]);
    expect(live.delta).toBeNull();
  });

  it('nav cells under changed tiles are re-evaluated: same answers and routes as a fresh grid', () => {
    const p = freeSite(20, 12);
    const live = createLiveTerrain(c, null);
    // warm the cached grid over the whole area first (a stale cache would keep these answers)
    const pts: [number, number][] = [];
    for (let dx = -24; dx <= 44; dx += 2) for (let dz = -24; dz <= 44; dz += 2) pts.push([p.x + dx, p.z + dz]);
    const before = pts.map(([x, z]) => navPassable(live.ctx, x, z));
    const from = { x: p.x - 24, z: p.z + 6 };
    const to = { x: p.x + 40, z: p.z + 14 };
    findPath(live.ctx, from, to, { margin: 80 });
    // a 6 m raised terrace: its 2 m blend ring becomes a cliff
    const d = bakeProject(base, emptyDelta(), { ...p, startY: p.startY + 6 }).delta;
    expect(live.apply(d)!.length).toBeGreaterThan(0);
    const fresh = { ...live.ctx }; // new object = brand-new nav grid
    const after = pts.map(([x, z]) => navPassable(live.ctx, x, z));
    expect(after).toEqual(pts.map(([x, z]) => navPassable(fresh, x, z)));
    expect(after.filter((v, i) => v !== before[i]).length).toBeGreaterThan(0); // the cliff really changed the grid
    expect(JSON.stringify(findPath(live.ctx, from, to, { margin: 80 }))).toBe(JSON.stringify(findPath(fresh, from, to, { margin: 80 })));
  });

  it('regroundInTiles moves only objects inside changed tiles onto the new ground', () => {
    const p = freeSite(8, 6);
    const d = bakeProject(base, emptyDelta(), { ...p, startY: p.startY + 1 }).delta;
    const live = createLiveTerrain(c, null);
    const keys = live.apply(d)!;
    const inside = { x: p.x + Math.sin(p.yaw) * 4, z: p.z + Math.cos(p.yaw) * 4, y: base(p.x + Math.sin(p.yaw) * 4, p.z + Math.cos(p.yaw) * 4) };
    const far = { x: p.x + 300, z: p.z, y: 12.345 };
    expect(regroundInTiles([inside, far], live.ctx.heightAt, keys)).toBe(1);
    expect(inside.y).toBeCloseTo(p.startY + 1, 1);
    expect(far.y).toBe(12.345);
    expect(regroundInTiles([inside], live.ctx.heightAt, [])).toBe(0);
  });

  it('client SampleCache.dropRect forgets only the samples in the rectangle', () => {
    let h = 1;
    const s = { heightAt: () => h, regionAt: (x: number, z: number) => c.world2!.regionAt(x, z), waterLevel: c.waterLevel, lake: c.lake };
    const cache = new SampleCache(s);
    const o1 = cache.get(10, 10);
    cache.get(100, 100);
    expect(cache.values()[o1]).toBe(1);
    h = 2;
    expect(cache.dropRect(0, 0, 16, 16)).toBe(1);
    expect(cache.values()[cache.get(10, 10)]).toBe(2);
    expect(cache.values()[cache.get(100, 100)]).toBe(1);
  });
});
