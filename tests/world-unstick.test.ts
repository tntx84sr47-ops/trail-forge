/**
 * WORLD W-A4: the hero is never stuck for more than ~2 s. Regression cases for the owner's QA "Stuck" category:
 * a pocket between finished buildings whose footprints overlap (the hand collision pushes the hero from one into the
 * other every step), a hero embedded in a trunk / rock (Jolt or a teleport onto it), and the cases that must NOT
 * teleport: pushing a wall from a free spot, standing still.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { embedded, freeSpot, nudgeSerial, unstickTick, type UnstickCtx } from '../shared/world/unstick.ts';
import type { VillageBuilding } from '../shared/villages/types.ts';
import { createPhysWorld } from '../shared/physics/jolt-world.ts';
import { createSweeper } from '../shared/physics/sweep.ts';

const flat: UnstickCtx = { villages: [], resources: [], heightAt: () => 0, wet: () => false, half: 800 };

describe('W-A4 auto-unstick (pure)', () => {
  it('embedded in a trunk with the stick held and no progress: nudged out within 2.1 s; free wall-push / idle never', () => {
    const ctx: UnstickCtx = { ...flat, resources: [{ kind: 'tree', x: 0, z: 0, hp: 10 }] };
    const p = { position: { x: 0.2, y: 1, z: 0 }, velocity: { x: 3.8, z: 0 } };
    expect(embedded(ctx, p.position.x, p.position.z)).toBe(true);
    let t = 0;
    while (t < 5 && !unstickTick(p, 3.8 / 20, 1 / 20, ctx)) t += 1 / 20;
    expect(t, 'nudged by ~2 s').toBeLessThan(2.1);
    expect(embedded(ctx, p.position.x, p.position.z)).toBe(false);
    expect(Math.hypot(p.position.x, p.position.z)).toBeLessThan(1.5);
    expect(nudgeSerial(p)).toBe(1);

    // pushing a wall from a free spot (touching the trunk edge, not inside): no teleport for 6 s
    const q = { position: { x: 0.68, y: 1, z: 0 }, velocity: { x: -3.8, z: 0 } };
    for (let i = 0; i < 120; i++) expect(unstickTick(q, 3.8 / 20, 1 / 20, ctx)).toBe(false);
    // embedded but the stick released: nothing
    const r = { position: { x: 0.1, y: 1, z: 0 }, velocity: { x: 0, z: 0 } };
    for (let i = 0; i < 120; i++) expect(unstickTick(r, 0, 1 / 20, ctx)).toBe(false);
  });

  it('free spot: dry, not up a cliff, out of footprints, in bounds; the wanted direction first', () => {
    const ctx: UnstickCtx = { ...flat, wet: (x) => x < -0.5, heightAt: (_x, z) => (z > 0.5 ? 5 : 0) };
    const s = freeSpot(ctx, 0, 0, Math.PI / 2)!; // wanted: +x
    expect(s.x).toBeGreaterThan(0.5);
    expect(Math.abs(s.z)).toBeLessThan(0.5);
    expect(freeSpot({ ...flat, wet: () => true }, 0, 0)).toBeNull();
  });
});

describe('W-A4 in the game', () => {
  it.each([
    [1, false],
    [2, false],
    [1, true],
  ] as const)('world v%i (Jolt %s): a pocket between overlapping houses no longer traps the hero', async (V, phys) => {
    const sw = phys ? createSweeper(await createPhysWorld()) : null;
    const g = createGame({ seed: 42, worldV: V });
    const v = g.state.villages[0]!;
    // three finished houses whose footprints (2.3 m + body) all cover one point P, away from the village core
    let P = { x: 0, z: 0 };
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      P = { x: v.center.x + Math.sin(a) * (v.radius + 30), z: v.center.z + Math.cos(a) * (v.radius + 30) };
      const dry = [0, 1, 2, 3, 4, 5, 6, 7].every((j) => g.heightAt(P.x + Math.sin(j) * 6, P.z + Math.cos(j) * 6) > g.heightAt(P.x, P.z) - 1.2 && g.heightAt(P.x + Math.sin(j) * 6, P.z + Math.cos(j) * 6) > 1);
      if (dry) break;
    }
    const mk = (i: number, a: number): VillageBuilding =>
      ({ id: `wa4-${i}`, type: 'house', level: 1, x: P.x + Math.sin(a) * 2.4, z: P.z + Math.cos(a) * 2.4, rot: 0, hp: 100, maxHp: 100, stage: 'done', progress: 1 }) as VillageBuilding;
    v.buildings.push(mk(0, 0), mk(1, (2 * Math.PI) / 3), mk(2, (4 * Math.PI) / 3));
    v.radius += 40; // keep them in the village's solid range
    const p = g.state.player;
    p.position.x = P.x;
    p.position.z = P.z;
    p.position.y = g.heightAt(P.x, P.z) + 1;
    g.command({ type: 'look', yaw: 0, pitch: 0 });
    g.command({ type: 'move', x: 0, z: 1 });
    let freeAt = -1;
    const ctx: UnstickCtx = { villages: g.state.villages, resources: [], heightAt: g.heightAt, wet: () => false, half: 990 };
    for (let i = 0; i < 100 && freeAt < 0; i++) {
      g.tick(1 / 20);
      sw?.sweep(g, 'hero', p, 1 / 20);
      expect(p.swimming, 'a dry test spot').toBeFalsy();
      if (!embedded(ctx, p.position.x, p.position.z) && Math.hypot(p.position.x - P.x, p.position.z - P.z) > 3) freeAt = (i + 1) / 20;
    }
    g.command({ type: 'move', x: 0, z: 0 });
    expect(freeAt, 'out of the pocket').toBeGreaterThan(0);
    expect(freeAt, 'within ~2 s (+ walking away)').toBeLessThan(3);
    console.log(`[W-A4] v${V}${phys ? ' + Jolt' : ''}: out of the 3-house pocket after ${freeAt.toFixed(2)} s, nudges ${nudgeSerial(p)}`);
  });

  it('walking into a house wall on purpose never teleports the hero', () => {
    const g = createGame({ seed: 42 });
    const v = g.state.villages[0]!;
    const house = v.buildings.find((b) => b.stage === 'done' && b.type === 'house')!;
    const p = g.state.player;
    p.position.x = house.x;
    p.position.z = house.z - 4;
    p.position.y = g.heightAt(p.position.x, p.position.z) + 1;
    g.command({ type: 'look', yaw: 0, pitch: 0 });
    g.command({ type: 'move', x: 0, z: 1 });
    let maxJump = 0;
    let lx = p.position.x;
    let lz = p.position.z;
    for (let i = 0; i < 120; i++) {
      g.tick(1 / 20);
      maxJump = Math.max(maxJump, Math.hypot(p.position.x - lx, p.position.z - lz));
      lx = p.position.x;
      lz = p.position.z;
    }
    expect(nudgeSerial(p)).toBe(0);
    expect(maxJump).toBeLessThan(0.5);
  });
});
