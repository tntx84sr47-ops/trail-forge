/**
 * WORLD W-B1: the world export the Godot pilot loads (scripts/godot-export.mts) is the game's world — heights match
 * shared heightAt to the quantisation step, and every standing tree / rock and finished building is in it. (The
 * committed godot/data files are not compared: other lanes may change the world; re-export with the script.)
 */
import { describe, expect, it } from 'vitest';
import { exportWorld } from '../scripts/godot-export.mts';
import { createGame } from '../shared/create-game.ts';

describe('Godot world export', () => {
  it.each([1, 2] as const)('world v%i seed 42: heights, trees, rocks, buildings, spawn', (V) => {
    const { meta, bin, heightAt } = exportWorld(42, V);
    expect(meta.format).toBe('trail-frontier-godot-world/1');
    expect(bin.length).toBe(meta.n * meta.n * 2);
    expect((meta.n - 1) * meta.cell).toBe(2 * meta.half);
    const q = new Uint16Array(bin.buffer, bin.byteOffset, meta.n * meta.n);
    let worst = 0;
    for (let k = 0; k < 400; k++) {
      const ix = (k * 7919) % meta.n;
      const iz = (k * 104729) % meta.n;
      const h = meta.hMin + q[iz * meta.n + ix]! * meta.hStep;
      worst = Math.max(worst, Math.abs(h - heightAt(-meta.half + ix * meta.cell, -meta.half + iz * meta.cell)));
    }
    expect(worst, 'quantised height vs game heightAt (m)').toBeLessThan(meta.hStep);
    const g = createGame({ seed: 42, worldV: V });
    expect(meta.trees.length).toBe(g.state.resources.filter((r) => r.kind === 'tree' && r.hp > 0).length);
    expect(meta.rocks.length).toBe(g.state.resources.filter((r) => r.kind === 'stone' && r.hp > 0).length);
    expect(meta.buildings.length).toBe(g.state.villages.reduce((s, v) => s + v.buildings.filter((b) => b.stage === 'done').length, 0));
    expect(meta.spawn.x).toBeCloseTo(g.state.player.position.x, 1);
    expect(meta.deco.length).toBeGreaterThan(500);
    for (const [x, z] of meta.deco.slice(0, 200)) expect(Math.hypot(x! - meta.lake.x, z! - meta.lake.z)).toBeGreaterThanOrEqual(98);
  }, 60_000);
});
