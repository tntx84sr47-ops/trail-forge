/**
 * W16 (EARTHWORKS-RULES.md sections 3, 6, 7): quest sites / finds / props in the protection set, "restore ground"
 * (relaxDelta + the earthRestore command) and the on-load clean-up of tiles under authored places.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { addItem } from '../shared/inventory.ts';
import { earthCircles, earthworkQuote, edgeSurvey, EW } from '../shared/earthworks-bill.ts';
import { earthCtxForGame, earthPlaces, guardLoadedGround, setEarthworksFeature } from '../shared/world/earthworks-hook.ts';
import { createLiveTerrain } from '../shared/world/terrain-live.ts';
import { bakeProject, decodeTile, deltaAt, emptyDelta, footprintProtection, relaxDelta, type Footprint, type TerrainDelta } from '../shared/world/terrain-delta.ts';
import { questSitesV2 } from '../shared/quest-sites.ts';
import { regionFinds } from '../shared/world/region-packs.ts';
import { createHeightContext } from '../shared/terrain.ts';

const SEED = 42;
const base = createHeightContext(SEED, 'moontrail', 2);
function game() {
  const g = createGame({ seed: SEED, worldV: 2 });
  g.state.labor.points = 2000;
  addItem(g.state.inventory, 'stone' as never, 2000);
  addItem(g.state.inventory, 'plank' as never, 1000);
  if (!g.state.inventory.some((r) => r.id === 'pick')) g.state.inventory.push({ id: 'pick' as never, qty: 1 });
  return g;
}
function site(g: ReturnType<typeof game>, lift = 0.8): Footprint {
  const ctx = earthCtxForGame(g)!;
  for (let z = -900; z <= 900; z += 23)
    for (let x = -900; x <= 900; x += 29) {
      const p: Footprint = { x, z, yaw: 0.3, length: 20, width: 8, startY: Math.round((base.heightAt(x, z) + lift) * 100) / 100, grade: 0, crossfall: 0 };
      if (footprintProtection(p, ctx.protect, EW.blend, earthCircles(g.state))) continue;
      if (edgeSurvey(base.heightAt, { ...p, startY: base.heightAt(x, z) }).maxStep > 0.6) continue;
      if (earthworkQuote(g.state, ctx, p).ok) return p;
    }
  throw new Error('no free site');
}
const toasts = (g: ReturnType<typeof game>) => g.drainEvents().filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);
const dig = (g: ReturnType<typeof game>, p: Footprint, tx: string) => g.command({ type: 'earthwork', p, hash: earthworkQuote(g.state, earthCtxForGame(g)!, p).hash, txId: tx });
const at = (x: number, z: number, len = 6, w = 6): Footprint => ({ x, z: z - len / 2, yaw: 0, length: len, width: w, startY: base.heightAt(x, z) + 0.5, grade: 0, crossfall: 0 });

describe('W16 earthworks: authored places, restore, clean-up on load', () => {
  it('quest sites, region finds and props are keep-out zones for a project', () => {
    const g = game();
    const ctx = earthCtxForGame(g)!;
    const places = earthPlaces(base, SEED, 'moontrail');
    expect(places.filter((c) => c.why === 'quest').length).toBe(questSitesV2(SEED, 'moontrail').length);
    expect(places.filter((c) => c.why === 'find').length).toBe(regionFinds(base).length);
    expect(places.some((c) => c.why === 'prop')).toBe(true);
    // a quest site that the model's own anchors (poi, lantern, dungeon ...) do not already cover reads 'quest'
    const reasons = new Set<string>();
    for (const q of questSitesV2(SEED, 'moontrail')) reasons.add(footprintProtection(at(q.x, q.z), ctx.protect, EW.blend) ?? 'free');
    for (const f of regionFinds(base)) reasons.add(footprintProtection(at(f.x, f.z), ctx.protect, EW.blend) ?? 'free');
    expect(reasons.has('free')).toBe(false);
    // with the model's own zones removed, the places layer alone still keeps every find and quest site
    const m = ctx.protect.model;
    const bare = { ...ctx.protect, model: { ...m, roads: [], rivers: [], villages: [], dungeons: [], bridges: [], poi: [], lanterns: [], bossArenas: [] }, lake: { x: 1e5, z: 1e5 }, camp: { x: 1e5, z: 1e5 } };
    const only = new Set<string>();
    for (const f of regionFinds(base)) only.add(footprintProtection(at(f.x, f.z), bare, EW.blend, [], false) ?? 'free');
    for (const q of questSitesV2(SEED, 'moontrail')) only.add(footprintProtection(at(q.x, q.z), bare, EW.blend, [], false) ?? 'free');
    expect(only.has('free')).toBe(false);
    expect(only.has('find')).toBe(true);
  });

  it('relaxDelta only shrinks offsets, zeroes the chosen posts and ramps the edge', () => {
    const p: Footprint = { x: 100, z: 100, yaw: 0.4, length: 20, width: 10, startY: base.heightAt(100, 100) + 2, grade: 0, crossfall: 0 };
    const d = bakeProject(base.heightAt, emptyDelta(), p).delta;
    const zero = (x: number, z: number) => x < 105; // cut the project in half
    const r = relaxDelta(d, zero)!;
    expect(r.delta.rev).toBe(d.rev + 1);
    for (let z = 90; z <= 130; z++)
      for (let x = 90; x <= 125; x++) {
        const a = deltaAt(d, x, z);
        const b = deltaAt(r.delta, x, z);
        expect(Math.abs(b)).toBeLessThanOrEqual(Math.abs(a) + 1e-9);
        if (x < 105) expect(b).toBe(0);
        if (x >= 107) expect(b).toBeCloseTo(a, 6); // beyond the 2 m ramp nothing changes
      }
    // the ramp: no step between neighbouring posts across the cut is the full 2 m height
    let worst = 0;
    for (let z = 95; z <= 125; z++) for (let x = 104; x <= 107; x++) worst = Math.max(worst, Math.abs(deltaAt(r.delta, x + 1, z) - deltaAt(r.delta, x, z)));
    expect(worst).toBeLessThan(1.6);
    expect(relaxDelta(d, () => false)).toBeNull();
    const all = relaxDelta(d, () => true)!;
    expect(Object.keys(all.delta.tiles).length).toBe(0);
  });

  it('earthRestore: adults only, behind the switch, refuses under a member, then returns the exact authored ground', () => {
    setEarthworksFeature(true);
    const g = game();
    const p = site(g);
    dig(g, p, 'r-1');
    expect(g.state.terrainDelta?.rev).toBe(1);
    const area = { x: p.x, z: p.z, yaw: p.yaw, length: p.length, width: p.width };
    // switch off: nothing
    setEarthworksFeature(false);
    toasts(g);
    g.command({ type: 'earthRestore', area });
    expect(toasts(g)).toContain('toast.earth_blocked');
    expect(g.state.terrainDelta?.rev).toBe(1);
    setEarthworksFeature(true);
    // a child profile is asked to fetch a grown-up
    const me = g.state.players?.[g.state.activeId] as { profile?: string } | undefined;
    if (me) {
      const was = me.profile;
      me.profile = 'child';
      g.command({ type: 'earthRestore', area: 'all' });
      expect(toasts(g)).toContain('toast.earth_child');
      expect(g.state.terrainDelta?.rev).toBe(1);
      me.profile = was;
    }
    // someone standing on the project: refused, nobody is moved
    const pos = g.state.player.position;
    const keep = { x: pos.x, z: pos.z };
    pos.x = p.x + Math.sin(p.yaw) * 10;
    pos.z = p.z + Math.cos(p.yaw) * 10;
    g.command({ type: 'earthRestore', area });
    expect(g.state.terrainDelta?.rev).toBe(1);
    pos.x = keep.x;
    pos.z = keep.z;
    // restore here: the middle of the project is back on the authored ground
    g.command({ type: 'earthRestore', area });
    expect(toasts(g)).toContain('toast.earth_done');
    expect(g.state.terrainDelta?.rev).toBe(2);
    const mx = p.x + Math.sin(p.yaw) * 10;
    const mz = p.z + Math.cos(p.yaw) * 10;
    expect(g.heightAt(mx, mz)).toBeCloseTo(base.heightAt(mx, mz), 6);
    // restore the whole world: the ground is exactly as authored everywhere
    dig(g, p, 'r-2');
    g.command({ type: 'earthRestore', area: 'all' });
    expect(Object.keys(g.state.terrainDelta!.tiles).length).toBe(0);
    for (let k = 0; k < 40; k++) {
      const x = p.x - 10 + k, z = p.z - 5 + k;
      expect(g.heightAt(x, z)).toBe(base.heightAt(x, z));
    }
    setEarthworksFeature(false);
  });

  it('on load, a tile under an authored place (an update moved a quest site there) goes back to the authored ground; the rest stays', () => {
    const g = createGame({ seed: SEED, worldV: 2 });
    const q = questSitesV2(SEED, 'moontrail').find((s) => Math.abs(s.x) < 900 && Math.abs(s.z) < 900)!;
    // an old layer: a mound right on the quest site plus a far-away terrace that touches nothing
    const far = site(game());
    let d: TerrainDelta = bakeProject(base.heightAt, emptyDelta(), { x: q.x - 4, z: q.z - 4, yaw: 0, length: 8, width: 8, startY: base.heightAt(q.x, q.z) + 1, grade: 0, crossfall: 0 }).delta;
    d = bakeProject(base.heightAt, d, far).delta;
    expect(deltaAt(d, q.x, q.z)).not.toBe(0);
    g.state.terrainDelta = d;
    const live = createLiveTerrain(base);
    live.load(d);
    const keys = guardLoadedGround(g.state, live);
    expect(keys.length).toBeGreaterThan(0);
    const nd = g.state.terrainDelta!;
    expect(nd.rev).toBe(d.rev + 1);
    expect(deltaAt(nd, q.x, q.z)).toBe(0);
    expect(live.ctx.heightAt(q.x, q.z)).toBeCloseTo(base.heightAt(q.x, q.z), 6);
    const fx = far.x + Math.sin(far.yaw) * 10, fz = far.z + Math.cos(far.yaw) * 10;
    expect(deltaAt(nd, fx, fz)).toBeCloseTo(deltaAt(d, fx, fz), 6); // the family's terrace is untouched
    // once per layer: a second call does nothing
    expect(guardLoadedGround(g.state, live)).toEqual([]);
    // a clean layer is left exactly as it was (same object)
    const g2 = createGame({ seed: SEED, worldV: 2 });
    const clean = bakeProject(base.heightAt, emptyDelta(), far).delta;
    g2.state.terrainDelta = clean;
    const live2 = createLiveTerrain(base, clean);
    expect(guardLoadedGround(g2.state, live2)).toEqual([]);
    expect(g2.state.terrainDelta).toBe(clean);
    expect(Object.values(clean.tiles).every((t) => decodeTile(t))).toBe(true);
  });
});
