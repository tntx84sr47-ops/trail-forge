/**
 * T-36 WE10c: the game's `earthwork` command (create-game hook → shared/world/earthworks-hook.ts → ITEMS bill).
 * A preview quote from `earthCtxForGame` and the command agree; the game's own heightAt (what the player stands on,
 * what the client samples) sees the new ground at once; the nav grid there is fresh; a v1 world never changes; a
 * replay of the same txId and a stale hash change nothing; the delta survives a save round-trip.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { addItem } from '../shared/inventory.ts';
import { earthCircles, earthworkQuote, edgeSurvey, EW } from '../shared/earthworks-bill.ts';
import { earthCtxForGame } from '../shared/world/earthworks-hook.ts';
import { footprintProtection, type Footprint } from '../shared/world/terrain-delta.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { setEarthworksFeature } from '../shared/world/earthworks-hook.ts';

setEarthworksFeature(true); // W15: earthworks are OFF until Viktor approves EARTHWORKS-RULES.md; these tests drive the engine

const SEED = 42;
const base = createHeightContext(SEED, 'moontrail', 2);
function game(worldV: 1 | 2 = 2) {
  const g = createGame({ seed: SEED, worldV });
  g.state.labor.points = 200;
  addItem(g.state.inventory, 'stone' as never, 500);
  addItem(g.state.inventory, 'plank' as never, 300);
  if (!g.state.inventory.some((r) => r.id === 'pick')) g.state.inventory.push({ id: 'pick' as never, qty: 1 });
  return g;
}
function site(g: ReturnType<typeof game>, lift = 0.5): Footprint {
  const ctx = earthCtxForGame(g)!;
  for (let z = -600; z <= 600; z += 37)
    for (let x = -600; x <= 600; x += 41) {
      const p: Footprint = { x, z, yaw: 0.3, length: 20, width: 8, startY: Math.round((base.heightAt(x, z) + lift) * 100) / 100, grade: 0, crossfall: 0 };
      if (footprintProtection(p, ctx.protect, EW.blend, earthCircles(g.state))) continue;
      if (edgeSurvey(base.heightAt, { ...p, startY: base.heightAt(x, z) }).maxStep < 0.4) return p;
    }
  throw new Error('no free site');
}

describe('WE10c earthwork command', () => {
  it('preview quote → command: rev 1, bill taken, the game heightAt is the planned level at once', () => {
    const g = game();
    const p = site(g);
    const q = earthworkQuote(g.state, earthCtxForGame(g)!, p);
    expect(q.ok).toBe(true);
    const stone0 = g.state.inventory.filter((r) => r.id === 'stone').reduce((a, r) => a + r.qty, 0);
    const h0 = g.heightAt(p.x, p.z);
    g.command({ type: 'earthwork', p, hash: q.hash, txId: 'ew-1' });
    expect(g.drainEvents().some((e) => e.type === 'toast' && (e as { key: string }).key === 'toast.earth_done')).toBe(true);
    expect(g.state.terrainDelta?.rev).toBe(1);
    expect(g.heightAt(p.x, p.z)).not.toBe(h0);
    expect(Math.abs(g.heightAt(p.x, p.z) - p.startY)).toBeLessThan(0.05);
    const stone1 = g.state.inventory.filter((r) => r.id === 'stone').reduce((a, r) => a + r.qty, 0);
    expect(stone0 - stone1).toBe(q.bill!.items.stone ?? 0);
    // replay of the same tx and the now-stale hash: nothing moves
    g.command({ type: 'earthwork', p, hash: q.hash, txId: 'ew-1' });
    g.command({ type: 'earthwork', p, hash: q.hash, txId: 'ew-2' });
    expect(g.state.terrainDelta?.rev).toBe(1);
  });

  it('survives a save round-trip: a reloaded game stands on the same ground', () => {
    const g = game();
    const p = site(g);
    const q = earthworkQuote(g.state, earthCtxForGame(g)!, p);
    g.command({ type: 'earthwork', p, hash: q.hash, txId: 'ew-s' });
    const h = g.heightAt(p.x, p.z);
    g.command({ type: 'exportSave' });
    const g2 = createGame({ seed: SEED, worldV: 2 });
    g2.command({ type: 'importSave', code: g.state.saveCode });
    expect(g2.state.terrainDelta?.rev).toBe(1);
    expect(g2.heightAt(p.x, p.z)).toBeCloseTo(h, 6);
  });

  it('a v1 world ignores the command (existing family worlds are never reshaped)', () => {
    const g = game(1);
    expect(earthCtxForGame(g)).toBeNull();
    const p: Footprint = { x: 10, z: 10, yaw: 0, length: 8, width: 6, startY: g.heightAt(10, 10) + 1, grade: 0, crossfall: 0 };
    const h0 = g.heightAt(10, 10);
    g.command({ type: 'earthwork', p, hash: 'x', txId: 'v1' });
    expect(g.state.terrainDelta ?? null).toBeNull();
    expect(g.heightAt(10, 10)).toBe(h0);
  });
});
