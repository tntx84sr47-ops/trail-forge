/**
 * ITEMS E15 (WE10c): the earthworks bill, quote and atomic commit on a real v2 world (WORLD's delta engine).
 * Digging never mints items; a fill bigger than the cut needs stone; high edges need a wall; labor pays for moving earth;
 * a stale hash, a child profile, a v1 world, protected spots (members online or offline, builds) and a missing bill change
 * nothing; a commit writes rev + 1 exactly once and the ground there is the planned level.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { createLiveTerrain } from '../shared/world/terrain-live.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { ledger } from '../shared/invariants.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import { EW, earthCircles, earthworkBill, earthworkCommit, earthworkQuote, edgeSurvey, type EarthCtx } from '../shared/earthworks-bill.ts';
import { footprintProtection, type Footprint } from '../shared/world/terrain-delta.ts';
import type { GameEvent, GameState } from '../shared/types.ts';

const SEED = 42;
const base = createHeightContext(SEED, 'moontrail', 2);
function world() {
  const g = createGame({ seed: SEED, worldV: 2 });
  const s = g.state;
  const live = createLiveTerrain(base, (s as { terrainDelta?: never }).terrainDelta ?? null);
  const ctx: EarthCtx = {
    baseHeightAt: base.heightAt,
    protect: { model: base.world2!, heightAt: live.ctx.heightAt, waterLevel: base.waterLevel, lake: base.lake, lakeRadius: base.lakeRadius, camp: base.camp },
    apply: (n) => void live.apply(n),
  };
  s.labor.points = 200;
  addItem(s.inventory, 'stone' as never, 500);
  addItem(s.inventory, 'plank' as never, 300);
  if (!s.inventory.some((r) => r.id === 'pick')) s.inventory.push({ id: 'pick' as never, qty: 1 });
  return { g, s, live, ctx };
}
/** A free 20×8 terrace site (deterministic scan), raised `lift` m above the centre ground. */
function site(s: GameState, ctx: EarthCtx, lift = 0.4): Footprint {
  for (let z = -600; z <= 600; z += 37)
    for (let x = -600; x <= 600; x += 41) {
      const p: Footprint = { x, z, yaw: 0.3, length: 20, width: 8, startY: Math.round((base.heightAt(x, z) + lift) * 100) / 100, grade: 0, crossfall: 0 };
      if (footprintProtection(p, ctx.protect, EW.blend, earthCircles(s))) continue;
      if (edgeSurvey(base.heightAt, { ...p, startY: base.heightAt(x, z) }).maxStep < 0.4) return p; // gentle ground
    }
  throw new Error('no free site');
}
const ev = (): GameEvent[] => [];

describe('E15 bill', () => {
  it('pure numbers: imported fill → stone, high edge → stone + plank, labor by volume; digging alone mints nothing', () => {
    const b = earthworkBill({ cut: 10, fill: 14 }, { wall: 3, maxStep: 0.9 }, 2);
    expect(b).toMatchObject({ imported: 4, wall: 3, items: { stone: 2 + 6, plank: 3 }, labor: 6, tiles: 2 });
    const dig = earthworkBill({ cut: 40, fill: 0 }, { wall: 0, maxStep: 0.2 }, 1);
    expect(dig.items).toEqual({});
    expect(dig.labor).toBe(10);
    expect(earthworkBill({ cut: 0, fill: 0 }, { wall: 0, maxStep: 0 }, 0).labor).toBe(1);
  });
  it('edge survey: a level footprint on the ground has no wall; lifted 1.5 m it walls the whole edge', () => {
    const flat = (_x: number, _z: number) => 10;
    const p: Footprint = { x: 0, z: 0, yaw: 0, length: 10, width: 4, startY: 10, grade: 0, crossfall: 0 };
    expect(edgeSurvey(flat, p).wall).toBe(0);
    const up = edgeSurvey(flat, { ...p, startY: 11.5 });
    expect(up.wall).toBe(2 * 10 + 2 * 4);
    expect(up.maxStep).toBe(1.5);
  });
});

describe('E15 quote and commit on a v2 world', () => {
  it('a terrace: quote → commit takes exactly the bill, writes rev 1, the ground there is the planned level', () => {
    const { s, live, ctx } = world();
    const p = site(s, ctx);
    const q = earthworkQuote(s, ctx, p);
    expect(q.ok, String(q.reason)).toBe(true);
    expect(q.bill!.labor).toBeGreaterThan(0);
    expect(earthworkQuote(s, ctx, p).hash).toBe(q.hash); // deterministic
    const stone = plainTotal(s.inventory, 'stone');
    const plank = plainTotal(s.inventory, 'plank');
    const labor = s.labor.points;
    const r = earthworkCommit(s, ctx, { type: 'earthwork', p, hash: q.hash, txId: 'e1' }, ev());
    expect(r.ok).toBe(true);
    expect(stone - plainTotal(s.inventory, 'stone')).toBe(q.bill!.items.stone ?? 0);
    expect(plank - plainTotal(s.inventory, 'plank')).toBe(q.bill!.items.plank ?? 0);
    expect(labor - s.labor.points).toBe(q.bill!.labor);
    expect((s as { terrainDelta?: { rev: number } }).terrainDelta!.rev).toBe(1);
    const [cx, cz] = [p.x + Math.sin(p.yaw) * 10, p.z + Math.cos(p.yaw) * 10];
    expect(Math.abs(live.ctx.heightAt(cx, cz) - p.startY)).toBeLessThan(0.02);
    // replayed tx and the old hash after the commit change nothing
    const l1 = JSON.stringify(ledger(s));
    expect(earthworkCommit(s, ctx, { type: 'earthwork', p, hash: q.hash, txId: 'e1' }, ev()).reason).toBe('dup');
    expect(earthworkCommit(s, ctx, { type: 'earthwork', p, hash: q.hash, txId: 'e2' }, ev()).reason).toBe('stale');
    expect(JSON.stringify(ledger(s))).toBe(l1);
    expect((s as { terrainDelta?: { rev: number } }).terrainDelta!.rev).toBe(1);
  });

  it('refusals change nothing: v1 world, child profile, too big, too steep, not enough stone or labor, a member standing there', () => {
    const { g, s, ctx } = world();
    g.addPlayer('mom', { profile: 'adult', char: 'hero' });
    const p = site(s, ctx, 1.2);
    const snap = () => JSON.stringify([ledger(s), s.labor.points, (s as { terrainDelta?: unknown }).terrainDelta ?? null]);
    const s0 = snap();
    const tryIt = (pp: Footprint = p) => {
      const q = earthworkQuote(s, ctx, pp);
      return earthworkCommit(s, ctx, { type: 'earthwork', p: pp, hash: q.hash, txId: `t${Math.random()}` }, ev()).reason;
    };
    expect(tryIt({ ...p, length: 40 })).toBe('size');
    expect(tryIt({ ...p, grade: 0.3 })).toBe('size');
    expect(tryIt({ ...p, startY: p.startY + 4 })).toBe('deep');
    expect(tryIt({ ...p, x: Number.NaN })).toBe('bad');
    const labor = s.labor.points;
    s.labor.points = 0;
    expect(tryIt()).toBe('labor');
    s.labor.points = labor;
    const stone = s.inventory.find((r) => r.id === 'stone')!;
    const keep = stone.qty;
    stone.qty = 0;
    if ((earthworkQuote(s, ctx, p).bill!.items.stone ?? 0) > 0) expect(tryIt()).toBe('need');
    stone.qty = keep;
    s.players[s.activeId]!.profile = 'child';
    expect(tryIt()).toBe('child');
    s.players[s.activeId]!.profile = 'adult';
    // an offline member asleep inside the footprint is protected
    const mom = (s.slices as Record<string, { player: { position: { x: number; z: number } } }>).mom ?? null;
    expect(mom).not.toBeNull();
    if (mom) {
      mom.player.position.x = p.x + Math.sin(p.yaw) * 10;
      mom.player.position.z = p.z + Math.cos(p.yaw) * 10;
      expect(tryIt()).toBe('player');
      mom.player.position.x += 500;
    }
    (s as { worldV?: number }).worldV = 1;
    expect(tryIt()).toBe('v1');
    (s as { worldV?: number }).worldV = 2;
    expect(snap()).toBe(s0);
    expect(tryIt()).toBeUndefined(); // and then it goes through
  });

  it('dig + fill back is two funded projects: the bag never gains anything, and the delta survives save / load', () => {
    const { g, s, ctx } = world();
    const p = site(s, ctx, -0.8);
    const before = ledger(s);
    const q1 = earthworkQuote(s, ctx, p);
    expect(earthworkCommit(s, ctx, { type: 'earthwork', p, hash: q1.hash, txId: 'd1' }, ev()).ok).toBe(true);
    const back = { ...p, startY: p.startY + 0.8 };
    const q2 = earthworkQuote(s, ctx, back);
    expect(earthworkCommit(s, ctx, { type: 'earthwork', p: back, hash: q2.hash, txId: 'd2' }, ev()).ok).toBe(true);
    const after = ledger(s);
    for (const [id, n] of Object.entries(after.units)) expect(n, id).toBeLessThanOrEqual(before.units[id] ?? 0);
    expect(after.coins).toBe(before.coins);
    const g2 = createGame({ seed: SEED, worldV: 2 });
    applySaveBlob(g2.state, deserializeSave(serializeState(s))!);
    expect((g2.state as { terrainDelta?: { rev: number } }).terrainDelta?.rev).toBe(2);
    void g;
  });
});
