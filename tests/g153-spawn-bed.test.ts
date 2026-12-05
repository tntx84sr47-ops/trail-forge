/**
 * G153: Rust-like sleeping mat = respawn; cabin = base only.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { knockOut } from '../shared/combat/hardcore.ts';
import { claimSpawnFromBuild, respawnAt } from '../shared/spawn-bed.ts';

describe('G153 spawn bed', () => {
  it('placing a bed sets spawn; knock-out wakes there, not only at camp', () => {
    const g = createGame({ seed: 41 });
    const before = { ...g.state.camp };
    g.state.build.selected = 'bed';
    g.state.build.ghostX = before.x + 8;
    g.state.build.ghostZ = before.z + 6;
    g.state.build.ghostY = g.heightAt(g.state.build.ghostX, g.state.build.ghostZ);
    g.state.build.canPlace = true;
    g.state.build.craftRefund = { wood: 4, fiber: 4 };
    g.command({ type: 'buildPlace' });
    expect(g.state.spawnBed).toBeTruthy();
    expect(g.state.spawnBed!.x).toBeCloseTo(before.x + 8, 5);

    g.state.player.position.x = before.x + 40;
    g.state.player.position.z = before.z + 40;
    g.state.vitals.hp = 0;
    const events: { type: string; key?: string }[] = [];
    knockOut(
      g.state,
      g.state.activeId,
      g.state.player.position,
      g.state.vitals,
      'fauna',
      (x, z) => g.heightAt(x, z),
      events as never,
    );
    expect(g.state.player.position.x).toBeCloseTo(g.state.spawnBed!.x, 5);
    expect(g.state.player.position.z).toBeCloseTo(g.state.spawnBed!.z, 5);
    expect(Math.hypot(g.state.player.position.x - before.x, g.state.player.position.z - (before.z + 4))).toBeGreaterThan(3);
  });

  it('cabin alone does not claim bag; claimSpawn needs a mat', () => {
    const g = createGame({ seed: 42 });
    g.state.build.selected = 'cabin';
    g.state.build.ghostX = g.state.camp.x + 10;
    g.state.build.ghostZ = g.state.camp.z + 10;
    g.state.build.ghostY = g.heightAt(g.state.build.ghostX, g.state.build.ghostZ);
    g.state.build.canPlace = true;
    g.state.build.craftRefund = { wood: 40, stone: 20, hide: 8 };
    g.command({ type: 'buildPlace' });
    expect(g.state.spawnBed).toBeFalsy();
    const wake = respawnAt(g.state);
    expect(wake.x).toBeCloseTo(g.state.camp.x, 5);

    const bed = {
      uid: 'btest',
      id: 'bed' as const,
      mat: 'wood' as const,
      hp: 100,
      owner: g.state.activeId,
      x: g.state.camp.x + 11,
      y: g.state.camp.y,
      z: g.state.camp.z + 11,
      rot: 0,
    };
    g.state.builds.push(bed);
    expect(claimSpawnFromBuild(g.state, bed)).toBe(true);
    g.command({ type: 'claimSpawn' });
    expect(g.state.spawnBed?.uid).toBe('btest');
  });
});
