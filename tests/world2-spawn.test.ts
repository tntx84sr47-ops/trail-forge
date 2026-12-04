import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { GROUND_MIN_Y, LAKE_CLEAR_R, okGround, regionAt, spawnWorld2Animals, spawnWorld2Resources, type World2Ctx } from '../shared/world2-spawn.ts';

const ctxFor = (seed: number): World2Ctx => {
  const t = createHeightContext(seed, 'moontrail', 2);
  const g = createGame({ seed, worldV: 2 } as never);
  return { seed, mapId: 'moontrail', heightAt: t.heightAt, camp: t.camp, lake: t.lake, villages: g.state.villages.map((v) => ({ center: v.center, radius: v.radius })) };
};

describe('world 2 spawn (resources and animals over the whole map)', () => {
  const ctx = ctxFor(7);
  const res = spawnWorld2Resources(ctx);
  const animals = spawnWorld2Animals(ctx);

  it('is deterministic and does not depend on the game RNG', () => {
    expect(spawnWorld2Resources(ctxFor(7))).toEqual(res);
    expect(spawnWorld2Animals(ctxFor(7))).toEqual(animals);
    expect(spawnWorld2Resources(ctxFor(8))).not.toEqual(res);
  });

  it('has a sane budget and unique ids', () => {
    expect(res.length).toBeGreaterThan(700);
    expect(res.length).toBeLessThan(1800);
    expect(animals.length).toBeGreaterThan(120);
    expect(animals.length).toBeLessThan(500);
    expect(new Set(res.map((r) => r.id)).size).toBe(res.length);
    expect(new Set(animals.map((a) => a.id)).size).toBe(animals.length);
    expect(res.every((r) => r.id.startsWith('w2r')) && animals.every((a) => a.id.startsWith('w2a'))).toBe(true);
  });

  it('covers the whole 2.2 km: every region and all four quadrants, far from the camp', () => {
    const regions = new Set(res.map((r) => regionAt(r.x, r.z)));
    for (const id of ['lake', 'forest', 'meadow', 'ridge', 'lighthouse', 'wild']) expect(regions.has(id as never)).toBe(true);
    const quad = (x: number, z: number) => `${x < 0 ? 'W' : 'E'}${z < 0 ? 'N' : 'S'}`;
    for (const set of [res, animals]) {
      const q = new Map<string, number>();
      for (const r of set) q.set(quad(r.x, r.z), (q.get(quad(r.x, r.z)) ?? 0) + 1);
      expect([...q.keys()].sort()).toEqual(['EN', 'ES', 'WN', 'WS']);
      for (const n of q.values()) expect(n).toBeGreaterThan(set.length * 0.08);
    }
    expect(res.filter((r) => Math.hypot(r.x, r.z) > 600).length).toBeGreaterThan(res.length * 0.3);
    expect(Math.max(...res.map((r) => Math.hypot(r.x, r.z)))).toBeGreaterThan(900);
  });

  it('keeps off the lake, the camp core, the villages, the water and the cliffs', () => {
    for (const r of [...res, ...animals.filter((a) => a.anim !== 'fly')]) {
      expect(Math.hypot(r.x - ctx.lake.x, r.z - ctx.lake.z)).toBeGreaterThanOrEqual(LAKE_CLEAR_R);
      expect(Math.hypot(r.x - ctx.camp.x, r.z - ctx.camp.z)).toBeGreaterThanOrEqual(110);
      for (const v of ctx.villages!) expect(Math.hypot(r.x - v.center.x, r.z - v.center.z)).toBeGreaterThan(v.radius);
      expect(okGround(ctx, r.x, r.z)).toBe(true);
    }
    for (const r of res) expect(r.y).toBeGreaterThan(GROUND_MIN_Y);
  });

  it('puts nodes on the high ground the v1 band (y < 22) would have left empty', () => {
    expect(res.filter((r) => r.y >= 22).length).toBeGreaterThan(150);
    expect(animals.filter((a) => a.y >= 22).length).toBeGreaterThan(10);
  });

  it('biomes look different: stone on the ridge, trees in the forest, fiber in the meadow', () => {
    const share = (region: string, kind: string) => {
      const here = res.filter((r) => regionAt(r.x, r.z) === region);
      return here.filter((r) => r.kind === kind).length / Math.max(1, here.length);
    };
    expect(share('ridge', 'stone')).toBeGreaterThan(0.4);
    expect(share('forest', 'tree')).toBeGreaterThan(0.4);
    expect(share('meadow', 'fiber')).toBeGreaterThan(0.3);
  });

  it('animals: only land and bird kinds of the map, no crocodiles or fish', () => {
    const kinds = new Set(animals.map((a) => a.kind));
    for (const k of ['crocodile', 'fish']) expect(kinds.has(k)).toBe(false);
    expect(kinds.has('deer')).toBe(true);
    expect(animals.some((a) => a.anim === 'fly')).toBe(true);
    expect(animals.every((a) => a.fear === 0 && Number.isFinite(a.y))).toBe(true);
  });

  it('a node has full hp and starts unharvested (same shape as v1)', () => {
    for (const r of res.slice(0, 50)) {
      expect(r.hp).toBe(r.maxHp);
      expect(r.respawn).toBe(0);
    }
  });
});
