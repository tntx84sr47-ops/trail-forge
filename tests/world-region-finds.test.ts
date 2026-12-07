/**
 * WORLD T-33 T33a — the region packs' finds in the v2 world (shared/world/region-packs.ts). Every find is surveyed on
 * the real terrain: dry, gentle, off the road surface, never inside a village building, reachable on foot from camp;
 * almost all stay at the pack's spot (the rest move a few metres). Deterministic per terrain. Claiming: once per world,
 * at the find, on foot; the pack's reward and a little XP; saved in `discovered`, so a reload keeps it. v1 / Florida:
 * no finds.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { waterAt } from '../shared/world/water.ts';
import { findPath } from '../shared/world/path.ts';
import { SOLID_R } from '../shared/world/village-solids.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { FINDS, REGION_PACKS, findAt, findCount, findKey, regionFinds } from '../shared/world/region-packs.ts';

const total = REGION_PACKS.reduce((n, p) => n + p.discoveries.length, 0);

describe('T-33 T33a region finds', () => {
  for (const seed of [7, 11, 23]) {
    it(`seed ${seed}: surveyed on the real terrain, reachable from camp, clear of village buildings`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const fs = regionFinds(c);
      expect(total).toBe(36);
      expect(fs.length).toBeGreaterThanOrEqual(total - 1);
      expect(new Set(fs.map((f) => f.id)).size).toBe(fs.length);
      expect(fs.filter((f) => f.moved === 0).length).toBeGreaterThanOrEqual(total - 6);
      for (const f of fs) {
        expect(f.moved).toBeLessThanOrEqual(FINDS.surveyM + 1e-9);
        expect(waterAt(c, f.x, f.z, 1.3).kind, f.id).toBe('dry');
        expect(c.world2!.roadAt(f.x, f.z)?.w ?? 0, f.id).toBeLessThan(FINDS.roadW);
        const h = c.heightAt(f.x, f.z);
        for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) expect(Math.abs(c.heightAt(f.x + dx, f.z + dz) - h), f.id).toBeLessThanOrEqual(FINDS.maxRise);
        const path = findPath(c, { x: 0, z: 0 }, { x: f.x, z: f.z });
        expect(path.ok, `${f.id} reachable from camp`).toBe(true);
      }
      const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
      for (const v of g.state.villages)
        for (const b of v.buildings as unknown as { type: string; x: number; z: number }[])
          for (const f of fs) expect(Math.hypot(b.x - f.x, b.z - f.z), `${f.id} vs ${v.id} ${b.type}`).toBeGreaterThan((SOLID_R[b.type] ?? 1.5) + 0.5);
      // the same list for the same terrain, and from a fresh terrain of the same seed
      expect(JSON.stringify(regionFinds(createHeightContext(seed, 'moontrail', 2)))).toBe(JSON.stringify(fs));
    });
  }

  it('claim once per world, on foot, at the find: reward, XP, toast; survives a save round trip', () => {
    const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.2);
    g.drainEvents();
    const c = createHeightContext(7, 'moontrail', 2);
    const f = regionFinds(c).find((x) => x.reward.length > 0)!;
    const r = f.reward[0]!;
    const p = g.state.player.position;
    const qty = () => g.state.inventory.filter((s) => s.id === r.id).reduce((n, s) => n + s.qty, 0);
    const before = qty();
    const xp0 = g.state.vitals.xp + g.state.vitals.level * 1e6;
    // T33f: with no find at hand the command marks the region you arrive in; every region is arrived here, so it is about finds only
    g.state.discovered.push(...['lake', 'forest', 'meadow', 'ridge', 'lighthouse'].map((r) => `region:${r}`));
    p.x = f.x + 40;
    p.z = f.z;
    expect(g.command({ type: 'regionFind' })).toBe(false);
    p.x = f.x + 1;
    p.z = f.z;
    g.state.player.mounted = true;
    expect(g.command({ type: 'regionFind' })).toBe(false);
    g.state.player.mounted = false;
    expect(findAt(g.state, c, p.x, p.z)?.id).toBe(f.id);
    expect(g.command({ type: 'regionFind' })).toBe(true);
    expect(g.state.discovered).toContain(findKey(f.id));
    expect(qty()).toBe(before + r.qty);
    expect(g.state.vitals.xp + g.state.vitals.level * 1e6).toBeGreaterThan(xp0);
    const toast = g.drainEvents().find((e) => e.type === 'toast' && e.key.startsWith('toast.find_')) as { key: string; args: Record<string, unknown> } | undefined;
    expect(toast?.key).toBe(`toast.find_${f.action}`);
    expect(toast?.args).toMatchObject({ ru: f.ru, en: f.en, n: 1 });
    // once per world
    expect(findAt(g.state, c, p.x, p.z)).toBeNull();
    expect(g.command({ type: 'regionFind' })).toBe(false);
    expect(qty()).toBe(before + r.qty);
    expect(findCount(g.state, c).found).toBe(1);
    // a reload keeps the claim
    const blob = deserializeSave(serializeState(g.state))!;
    const g2 = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, blob);
    expect(g2.state.discovered).toContain(findKey(f.id));
    expect(findAt(g2.state, c, f.x, f.z)).toBeNull();
  });

  it('v1 and Florida worlds have no finds', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    const f = regionFinds(c)[0]!;
    for (const opts of [{ seed: 7, worldV: 1, mapId: 'moontrail' }, { seed: 7, worldV: 2, mapId: 'florida' }]) {
      const g = createGame(opts as never);
      g.state.player.position.x = f.x;
      g.state.player.position.z = f.z;
      expect(findAt(g.state, c, f.x, f.z)).toBeNull();
      expect(findCount(g.state, c).total).toBe(0);
      expect(g.command({ type: 'regionFind' })).toBe(false);
    }
  });
});
