/**
 * WORLD M1d: the optional Golden bench (web ?bench=1&golden=1, Godot --golden). Its spots come from one shared function,
 * the export carries them for Godot together with the fields godot/scripts/world.gd reads, and the exported grid
 * follows the game's ground at the spots. The locked v1 WD contract is not changed.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { GOLDEN, GOLDEN_SCENES, goldenBenchSpots } from '../shared/world/golden-scene.ts';
import { WD_CONTRACT } from '../shared/world/bench-contract.ts';

const G = JSON.parse(readFileSync('godot/data/golden-v2-s42.json', 'utf8'));
const bin = readFileSync('godot/data/golden-height-v2-s42.bin');

describe('M1d golden bench', () => {
  it('spots: one per checkpoint, named golden-*, the export = the shared function', () => {
    const spots = goldenBenchSpots(G.checkpoints);
    expect(spots.map((s) => s.name)).toEqual([...GOLDEN_SCENES]);
    expect(G.bench.spots.map(({ gy: _gy, ...s }: { gy: number }) => s)).toEqual(spots);
    expect(G.bench.contract.scenes).toEqual([...GOLDEN_SCENES]);
    // same camera, timings and stats as the locked contract; the v1 contract itself still names its own scenes
    expect({ ...G.bench.contract, scenes: WD_CONTRACT.scenes }).toEqual(JSON.parse(JSON.stringify(WD_CONTRACT)));
    expect(WD_CONTRACT.scenes).toEqual(['camp', 'village', 'forest']);
  });

  it('views: camp in front of the camp, ford from the bank, Lakeside from beyond the stable', () => {
    const [camp, river, market] = goldenBenchSpots(G.checkpoints);
    const cp = (id: string) => G.checkpoints.find((c: { id: string }) => c.id === id);
    expect(Math.hypot(camp!.px - cp('camp').x, camp!.pz - cp('camp').z)).toBeCloseTo(-GOLDEN.benchViews.camp.back, 3);
    expect(Math.hypot(river!.px - G.ford.x, river!.pz - G.ford.z)).toBeCloseTo(GOLDEN.benchViews.river.back, 3);
    // the market spot stands beyond the stable and looks back across it toward the market
    const toMarket = Math.atan2(cp('market').x - market!.px, cp('market').z - market!.pz);
    expect(Math.abs(Math.atan2(Math.sin(toMarket - market!.heading), Math.cos(toMarket - market!.heading)))).toBeLessThan(0.01);
    expect(Math.hypot(market!.px - cp('market').x, market!.pz - cp('market').z)).toBeGreaterThan(Math.hypot(G.stable.x - cp('market').x, G.stable.z - cp('market').z));
    for (const s of [camp, river, market]) {
      expect(s!.px).toBeGreaterThan(G.window.minX + 20);
      expect(s!.px).toBeLessThan(G.window.maxX - 20);
      expect(s!.pz).toBeGreaterThan(G.window.minZ + 20);
      expect(s!.pz).toBeLessThan(G.window.maxZ - 20);
    }
  });

  it('carries what world.gd reads: origin, height file, buildings with the stable, spawn', () => {
    expect(G.origin).toEqual([G.window.cx, G.window.cz]);
    expect(G.heightFile).toBe('golden-height-v2-s42');
    expect(G.half).toBe(GOLDEN.half);
    expect(bin.length).toBe(G.n * G.n * 2);
    const types = G.buildings.map((b: { type: string }) => b.type);
    expect(types).toContain('stable');
    expect(types.filter((t: string) => t !== 'stable')).toEqual(G.village.buildings.map((b: { type: string }) => b.type));
    expect([G.spawn.x, G.spawn.z]).toEqual([G.bench.spots[0].px, G.bench.spots[0].pz]);
    for (const r of G.rivers) expect(r.width).toBeGreaterThan(0);
  });

  it('the exported grid (with the origin offset) follows the game ground at the spots', () => {
    const g = createGame({ seed: GOLDEN.seed, worldV: GOLDEN.worldV, mapId: GOLDEN.mapId });
    const at = (i: number, j: number) => G.hMin + bin.readUInt16LE((j * G.n + i) * 2) * G.hStep;
    for (const s of G.bench.spots) {
      const fx = (s.px - G.origin[0] + G.half) / G.cell;
      const fz = (s.pz - G.origin[1] + G.half) / G.cell;
      const ix = Math.floor(fx);
      const iz = Math.floor(fz);
      const tx = fx - ix;
      const tz = fz - iz;
      const a = at(ix, iz) + (at(ix + 1, iz) - at(ix, iz)) * tx;
      const b = at(ix, iz + 1) + (at(ix + 1, iz + 1) - at(ix, iz + 1)) * tx;
      const grid = a + (b - a) * tz;
      expect(grid).toBeCloseTo(s.gy, 1);
      // 2 m cells: within 0.3 m of the game's exact ground even on the river bank
      expect(Math.abs(grid - g.heightAt(s.px, s.pz)), s.name).toBeLessThan(0.3);
    }
  });
});
