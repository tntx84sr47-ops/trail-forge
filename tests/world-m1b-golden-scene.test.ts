/**
 * WORLD M1b: the Golden Scene contract. The ~500 m window of the real v2 seed-42 world must keep holding the three
 * checkpoints (camp, the lake_outflow ford, Lakeside grown to a village with market + workshop + a stable), and the
 * committed Godot export must match what the shared code builds now.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { buildGoldenScene, GOLDEN, type GoldenGame, type GoldenRiver, type GoldenScene } from '../shared/world/golden-scene.ts';
import { STABLE } from '../shared/world/stables.ts';
import { exportGolden } from '../scripts/golden-export.mts';

function build(): { s: GoldenScene; heightAt: (x: number, z: number) => number; waterLevel: number } {
  const ctx = createHeightContext(GOLDEN.seed, GOLDEN.mapId, GOLDEN.worldV);
  const g = createGame({ seed: GOLDEN.seed, worldV: GOLDEN.worldV, mapId: GOLDEN.mapId });
  const s = buildGoldenScene(g as unknown as GoldenGame, (ctx.world2?.rivers ?? []) as unknown as GoldenRiver[], ctx.waterLevel);
  return { s, heightAt: g.heightAt, waterLevel: ctx.waterLevel };
}

describe('M1b Golden Scene contract', () => {
  const { s, heightAt, waterLevel } = build();
  const inside = (x: number, z: number, m: number) => x >= s.window.minX + m && x <= s.window.maxX - m && z >= s.window.minZ + m && z <= s.window.maxZ - m;

  it('is one ~500 x 500 m window of the real world (world size unchanged)', () => {
    expect(s.window.maxX - s.window.minX).toBe(2 * GOLDEN.half);
    expect(s.window.maxZ - s.window.minZ).toBe(2 * GOLDEN.half);
    expect(GOLDEN.half * 2).toBe(500);
    // v2 world is 2 x 2 km: the window lies inside it
    expect(Math.max(Math.abs(s.window.minX), Math.abs(s.window.maxX), Math.abs(s.window.minZ), Math.abs(s.window.maxZ))).toBeLessThan(990);
  });

  it('holds the three checkpoints and the stable, away from the edge', () => {
    expect(s.checkpoints.map((c) => c.id)).toEqual(['camp', 'river', 'market']);
    for (const c of s.checkpoints) expect(inside(c.x, c.z, GOLDEN.margin), c.id).toBe(true);
    expect(inside(s.stable.x, s.stable.z, GOLDEN.margin)).toBe(true);
    for (const c of s.checkpoints) expect(Number.isFinite(c.heading)).toBe(true);
  });

  it('river checkpoint is the W71/W73 ford: wading depth, flow along +z', () => {
    expect(Math.hypot(s.ford.x - 248.34, s.ford.z + 43.78)).toBeLessThan(1);
    expect(s.ford.depth).toBeGreaterThan(0.5);
    expect(s.ford.depth).toBeLessThanOrEqual(1);
    expect(Math.hypot(s.ford.ux, s.ford.uz)).toBeCloseTo(1, 1);
  });

  it('Lakeside grows by its own rules to a village with market, workshop and hall', () => {
    expect(s.village.id).toBe('lakeside');
    expect(s.village.tier).toBe('village');
    const types = s.village.buildings.map((b) => b.type);
    for (const t of GOLDEN.need) expect(types, t).toContain(t);
    for (const b of s.village.buildings) expect(inside(b.x, b.z, 0), b.type).toBe(true);
  });

  it('stable stands on the live stable rule: dry, clear of buildings, gate facing the village', () => {
    expect(heightAt(s.stable.x, s.stable.z)).toBeGreaterThan(waterLevel + 0.6);
    for (const b of s.village.buildings) expect(Math.hypot(b.x - s.stable.x, b.z - s.stable.z)).toBeGreaterThanOrEqual(STABLE.w / 2 + 5 - 0.02);
    const toV = Math.atan2(s.village.cx - s.stable.x, s.village.cz - s.stable.z);
    expect(Math.abs(Math.atan2(Math.sin(toV - s.stable.yaw), Math.cos(toV - s.stable.yaw)))).toBeLessThan(0.01);
  });

  it('has forest and rocks in the window, and three fixed presets', () => {
    expect(s.trees.length).toBeGreaterThan(20);
    expect(s.rocks.length).toBeGreaterThan(20);
    expect(Object.keys(GOLDEN.presets)).toEqual(['day', 'night', 'rain']);
    for (const p of Object.values(GOLDEN.presets)) {
      expect(p.timeOfDay).toBeGreaterThanOrEqual(0);
      expect(p.timeOfDay).toBeLessThan(1);
      expect(['clear', 'rain', 'storm', 'fog']).toContain(p.weather);
    }
  });

  it('is deterministic, and the committed Godot export is current', () => {
    expect(JSON.stringify(build().s)).toBe(JSON.stringify(s));
    const { meta, bin } = exportGolden();
    const file = JSON.parse(readFileSync('godot/data/golden-v2-s42.json', 'utf8'));
    expect(file).toEqual(JSON.parse(JSON.stringify(meta)));
    expect(readFileSync('godot/data/golden-height-v2-s42.bin').equals(bin)).toBe(true);
  });
});
