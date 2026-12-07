/**
 * T-36 WE10d: a guest phone in a room. The room frame replaces `state.terrainDelta` (online-sim → linkReplica) and the
 * guest game's live terrain must follow on its next tick: heightAt is the planned level, resources in the changed
 * tiles are re-grounded, an older or malformed delta never rolls the ground back, a v1 world never changes.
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
function host() {
  const g = createGame({ seed: SEED, worldV: 2 });
  g.state.labor.points = 200;
  addItem(g.state.inventory, 'stone' as never, 500);
  addItem(g.state.inventory, 'plank' as never, 300);
  if (!g.state.inventory.some((r) => r.id === 'pick')) g.state.inventory.push({ id: 'pick' as never, qty: 1 });
  return g;
}
function site(g: ReturnType<typeof host>, lift: number): Footprint {
  const ctx = earthCtxForGame(g)!;
  for (let z = -600; z <= 600; z += 37)
    for (let x = -600; x <= 600; x += 41) {
      const p: Footprint = { x, z, yaw: 0.3, length: 20, width: 8, startY: Math.round((base.heightAt(x, z) + lift) * 100) / 100, grade: 0, crossfall: 0 };
      if (footprintProtection(p, ctx.protect, EW.blend, earthCircles(g.state))) continue;
      if (edgeSurvey(base.heightAt, { ...p, startY: base.heightAt(x, z) }).maxStep < 0.4) return p;
    }
  throw new Error('no free site');
}
const frame = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T; // what arrives over the wire

describe('WE10d guest terrain follows the room', () => {
  it('a newer delta from a frame reshapes the guest ground on the next tick and re-grounds a node there', () => {
    const h = host();
    const p = site(h, 0.6);
    const q = earthworkQuote(h.state, earthCtxForGame(h)!, p);
    h.command({ type: 'earthwork', p, hash: q.hash, txId: 'ew-g1' });
    expect(h.state.terrainDelta?.rev).toBe(1);

    const guest = createGame({ seed: SEED, worldV: 2 });
    const h0 = guest.heightAt(p.x, p.z);
    // a node standing at the edge of the footprint on the old ground
    const node = { ...frame(guest.state.resources[0]!), id: 'we10d-node', x: p.x, z: p.z, y: h0 };
    guest.state.resources.push(node as never);
    guest.state.terrainDelta = frame(h.state.terrainDelta)!;
    expect(guest.heightAt(p.x, p.z)).toBe(h0); // not yet: the frame only replaced state
    guest.tick(1 / 30);
    expect(Math.abs(guest.heightAt(p.x, p.z) - p.startY)).toBeLessThan(0.05);
    expect(guest.heightAt(p.x, p.z)).toBeCloseTo(h.heightAt(p.x, p.z), 6);
    const n = guest.state.resources.find((r) => r.id === 'we10d-node')!;
    expect(n.y).toBeCloseTo(guest.heightAt(p.x, p.z), 6);
  });

  it('an older or malformed delta never rolls the guest ground back', () => {
    const h = host();
    const p = site(h, 0.6);
    const q = earthworkQuote(h.state, earthCtxForGame(h)!, p);
    h.command({ type: 'earthwork', p, hash: q.hash, txId: 'ew-g2' });
    const guest = createGame({ seed: SEED, worldV: 2 });
    guest.state.terrainDelta = frame(h.state.terrainDelta)!;
    guest.tick(1 / 30);
    const lifted = guest.heightAt(p.x, p.z);
    guest.state.terrainDelta = { v: 1, base: 2, rev: 0, tiles: {} };
    guest.tick(1 / 30);
    expect(guest.heightAt(p.x, p.z)).toBe(lifted);
    guest.state.terrainDelta = { v: 1, base: 2, rev: 9, tiles: { bad: 'x' } } as never;
    guest.tick(1 / 30);
    expect(guest.heightAt(p.x, p.z)).toBe(lifted);
  });

  it('a v1 world ignores a delta in state', () => {
    const h = host();
    const p = site(h, 0.6);
    const q = earthworkQuote(h.state, earthCtxForGame(h)!, p);
    h.command({ type: 'earthwork', p, hash: q.hash, txId: 'ew-g3' });
    const g1 = createGame({ seed: SEED, worldV: 1 });
    const h0 = g1.heightAt(p.x, p.z);
    g1.state.terrainDelta = frame(h.state.terrainDelta)!;
    g1.tick(1 / 30);
    expect(g1.heightAt(p.x, p.z)).toBe(h0);
  });
});
