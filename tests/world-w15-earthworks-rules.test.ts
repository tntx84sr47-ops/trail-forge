/**
 * W15 (P0 S-20275a6): earthworks rules guard (docs/world/EARTHWORKS-RULES.md).
 *  - R0: the feature is OFF by default (owner 2026-12-07 Q2): the command changes nothing, a loaded delta still loads.
 *  - R3: stacked projects can never take the ground more than 3 m from the authored ground (no pit or tower step by step).
 *  - R6: per-world cap 1024 tiles (owner Q8) + save-size check.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { addItem } from '../shared/inventory.ts';
import { earthCircles, earthworkQuote, edgeSurvey, EW } from '../shared/earthworks-bill.ts';
import { EARTH_ABS_MAX, earthCtxForGame, earthworksFeatureOn, setEarthworksFeature } from '../shared/world/earthworks-hook.ts';
import { DELTA_MAX_BYTES, DELTA_MAX_TILES, DELTA_POSTS, deltaBytes, deltaMaxAbs, emptyDelta, encodeTile, footprintProtection, sanitizeDelta, type Footprint, type TerrainDelta } from '../shared/world/terrain-delta.ts';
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
/** A flat free site where a 20 x 8 cut of `depth` metres passes the quote. */
function site(g: ReturnType<typeof game>, depth: number): Footprint {
  const ctx = earthCtxForGame(g)!;
  for (let z = -900; z <= 900; z += 23)
    for (let x = -900; x <= 900; x += 29) {
      const p: Footprint = { x, z, yaw: 0.3, length: 20, width: 8, startY: Math.round((base.heightAt(x, z) - depth) * 100) / 100, grade: 0, crossfall: 0 };
      if (base.heightAt(x, z) < base.waterLevel + 8) continue; // high ground: the waterline rule must not be what refuses
      if (footprintProtection(p, ctx.protect, EW.blend, earthCircles(g.state))) continue;
      if (edgeSurvey(base.heightAt, { ...p, startY: base.heightAt(x, z) }).maxStep > 0.6) continue;
      if (earthworkQuote(g.state, ctx, p).ok) return p;
    }
  throw new Error('no free site');
}
const toasts = (g: ReturnType<typeof game>) => g.drainEvents().filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);

describe('W15 earthworks rules guard', () => {
  it('R0: OFF by default — a valid, paid command changes nothing and says so calmly', () => {
    expect(earthworksFeatureOn()).toBe(false);
    const g = game();
    const p = site(g, 1);
    const q = earthworkQuote(g.state, earthCtxForGame(g)!, p);
    expect(q.ok).toBe(true);
    const h0 = g.heightAt(p.x, p.z);
    const labor0 = g.state.labor.points;
    g.command({ type: 'earthwork', p, hash: q.hash, txId: 'off-1' });
    expect(toasts(g)).toContain('toast.earth_blocked');
    expect(g.state.terrainDelta?.rev ?? 0).toBe(0);
    expect(g.heightAt(p.x, p.z)).toBe(h0);
    expect(g.state.labor.points).toBe(labor0);
  });

  it('R0: a save that already holds earthworks still loads its ground while the feature is off', () => {
    setEarthworksFeature(true);
    const g = game();
    const p = site(g, 1);
    g.command({ type: 'earthwork', p, hash: earthworkQuote(g.state, earthCtxForGame(g)!, p).hash, txId: 'on-1' });
    expect(g.state.terrainDelta?.rev).toBe(1);
    const h = g.heightAt(p.x, p.z);
    g.command({ type: 'exportSave' });
    setEarthworksFeature(false);
    const g2 = createGame({ seed: SEED, worldV: 2 });
    g2.command({ type: 'importSave', code: g.state.saveCode });
    expect(g2.heightAt(p.x, p.z)).toBeCloseTo(h, 6);
  });

  it('R3: a cut nested inside a cut is refused once it would go deeper than 3 m below the authored ground', () => {
    setEarthworksFeature(true);
    const g = game();
    const p = site(g, 2.4);
    g.command({ type: 'earthwork', p, hash: earthworkQuote(g.state, earthCtxForGame(g)!, p).hash, txId: 'pit-1' });
    expect(g.state.terrainDelta?.rev).toBe(1);
    // a narrow cut inside the first one: its edges stand on the first cut's floor, so the 3 m edge rule alone passes it
    const inner: Footprint = { ...p, x: p.x + Math.sin(p.yaw) * 5, z: p.z + Math.cos(p.yaw) * 5, length: 10, width: 3, startY: p.startY - 2.6 };
    const q = earthworkQuote(g.state, earthCtxForGame(g)!, inner);
    expect(q.reason ?? "ok").toBe("ok"); // the bill alone allows it ...
    expect(deltaMaxAbs(q.next!, q.tiles)).toBeGreaterThan(EARTH_ABS_MAX);
    toasts(g);
    g.command({ type: 'earthwork', p: inner, hash: q.hash, txId: 'pit-2' });
    expect(toasts(g)).toContain('toast.earth_blocked'); // ... the rules guard does not
    expect(g.state.terrainDelta?.rev).toBe(1);
    expect(deltaMaxAbs(g.state.terrainDelta!)).toBeLessThanOrEqual(EARTH_ABS_MAX + 1e-6);
    // a shallower nested cut that stays inside the 3 m band is fine
    const ok: Footprint = { ...inner, startY: p.startY - 0.4 };
    const q2 = earthworkQuote(g.state, earthCtxForGame(g)!, ok);
    expect(q2.ok).toBe(true);
    g.command({ type: 'earthwork', p: ok, hash: q2.hash, txId: 'pit-3' });
    expect(g.state.terrainDelta?.rev).toBe(2);
    setEarthworksFeature(false);
  });

  it('R6: cap 1024 tiles with a save-size check; a full world is ~800 KB and loads', () => {
    expect(DELTA_MAX_TILES).toBe(1024);
    const t = new Int16Array(DELTA_POSTS * DELTA_POSTS);
    for (let i = 0; i < t.length; i++) t[i] = (i * 37) % 300 - 150;
    const enc = encodeTile(t);
    const full: TerrainDelta = { ...emptyDelta(), rev: 9, tiles: {} };
    for (let i = 0; i < DELTA_MAX_TILES; i++) full.tiles[`${(i % 60) - 30},${Math.floor(i / 60) - 30}`] = enc;
    expect(deltaBytes(full)).toBeLessThan(DELTA_MAX_BYTES);
    expect(Object.keys(sanitizeDelta(full)!.tiles).length).toBe(DELTA_MAX_TILES);
    expect(deltaMaxAbs(full)).toBeCloseTo(1.5, 6);
    const over = { ...full, tiles: { ...full.tiles, '40,40': enc } };
    expect(sanitizeDelta(over)).toBeNull(); // refused whole, never cut (a cut list would flatten tiles)
    const fat = { ...emptyDelta(), rev: 1, tiles: { '0,0': enc + 'A'.repeat(DELTA_MAX_BYTES) } };
    expect(sanitizeDelta(fat)).toBeNull();
  });
});
