// COMBAT RANGED-1 R3 — touch aim assist (shared/combat/aim-assist.ts, docs/combat/RANGED-1.md §7).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { spawnMob } from '../shared/combat/mobs.ts';
import { aimCamera } from '../shared/aim.ts';
import { aimFriction, autoRefire, autoRelease, canRecharge, targetAngle } from '../shared/combat/aim-assist.ts';
import { SLING } from '../shared/combat/sling-spin.ts';
import type { GameEvent } from '../shared/types.ts';

function game(tool: string) {
  const g = createGame({ seed: 13 });
  g.command({ type: 'setFamily', on: false });
  g.state.hotbar[g.state.hotbarIndex] = tool as never;
  g.state.animals = [];
  if (g.state.combat) g.state.combat.mobs = [];
  g.drainEvents();
  return g;
}
/** A mob `deg` degrees to the right of the camera ray, `dist` m away. */
function mobAt(g: ReturnType<typeof game>, deg: number, dist = 15) {
  const p = g.state.player;
  const cam = aimCamera({ yaw: p.yaw, pitch: p.pitch, x: p.position.x, y: p.position.y, z: p.position.z }, p.aiming);
  const yaw = p.yaw - (deg * Math.PI) / 180;
  const x = cam.x + Math.sin(yaw) * Math.cos(p.pitch) * dist;
  const z = cam.z + Math.cos(yaw) * Math.cos(p.pitch) * dist;
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  const m = spawnMob(g.state, 'touched_wolf', x, z, env)!;
  m.y = cam.y - Math.sin(p.pitch) * dist - 0.6; // centre on the ray height
  return m;
}

describe('RANGED-1 R3 aim assist — friction (a)', () => {
  it('touch look slows to ×0.8 (K1; was ×0.6) within 2.5° of a target, not at 4°', () => {
    const g = game('sling');
    g.state.player.pitch = 0;
    mobAt(g, 1.5);
    expect(targetAngle(g.state)).toBeLessThan((2.5 * Math.PI) / 180);
    expect(aimFriction(g.state, 'touch')).toBe(0.8);
    g.state.combat!.mobs = [];
    mobAt(g, 4);
    expect(aimFriction(g.state, 'touch')).toBe(1);
  });

  it('no friction: PC mouse, a non-ranged tool, an open panel, calmed creatures, targets past 40 m', () => {
    const g = game('dart_rifle');
    g.state.player.pitch = 0;
    const m = mobAt(g, 1);
    expect(aimFriction(g.state, 'touch')).toBe(0.8);
    expect(aimFriction(g.state, 'mouse')).toBe(1);
    g.state.hotbar[g.state.hotbarIndex] = 'axe' as never;
    expect(aimFriction(g.state, 'touch')).toBe(1);
    g.state.hotbar[g.state.hotbarIndex] = 'dart_rifle' as never;
    g.state.panel = 'craft' as never;
    expect(aimFriction(g.state, 'touch')).toBe(1);
    g.state.panel = null as never;
    m.mode = 'calmed';
    expect(aimFriction(g.state, 'touch')).toBe(1);
    g.state.combat!.mobs = [];
    mobAt(g, 0.5, 60);
    expect(aimFriction(g.state, 'touch')).toBe(1);
  });
});

const run = (g: { state: { player: { velocity: { x: number; y: number; z: number } } } }) => (g.state.player.velocity = { x: 2, y: 0, z: 0 }); // K2: auto only while the hero moves
describe('RANGED-1 R3 aim assist — run-and-shoot (b)', () => {
  it('sling held on a target lets go in the perfect window, not before; bow once steady', () => {
    const g = game('sling');
    g.command({ type: 'aim', on: true });
    g.state.aimTargetId = 'mob:x';
    // tick to just before 0.9 s, then into the window
    for (let t = 0; t < 0.85; t += 0.05) g.tick(0.05);
    g.state.aimTargetId = 'mob:x';
    run(g);
    expect(autoRelease(g.state)).toBe(false);
    g.tick(SLING.perfectFrom - 0.85 + 0.01 - 0.0000001);
    g.state.aimTargetId = 'mob:x';
    run(g);
    expect(autoRelease(g.state)).toBe(true);
    expect(autoRelease(g.state, 0.1)).toBe(false); // K2: the dot has not settled for SETTLE_S yet
    g.state.player.velocity = { x: 0, y: 0, z: 0 };
    expect(autoRelease(g.state)).toBe(false); // K2: standing still = manual release
    run(g);
    g.state.aimTargetId = null;
    expect(autoRelease(g.state)).toBe(false); // the dot is not on a target: manual
    const b = game('bow');
    b.command({ type: 'aim', on: true });
    for (let t = 0; t < 1.0; t += 0.05) b.tick(0.05);
    b.state.aimTargetId = 'mob:x';
    run(b);
    expect(autoRelease(b.state)).toBe(false); // full draw, not yet steady
    for (let t = 0; t < 0.9; t += 0.05) b.tick(0.05);
    b.state.aimTargetId = 'mob:x';
    run(b);
    expect(autoRelease(b.state)).toBe(true);
  });

  it('blowpipe held on a target refires at its reload cadence; charge tools restart after the reload', () => {
    const g = game('dart_rifle');
    g.state.aimTargetId = 'mob:x';
    expect(autoRefire(g.state)).toBe(true);
    g.command({ type: 'fire' });
    g.state.aimTargetId = 'mob:x';
    expect(autoRefire(g.state)).toBe(false); // reloading 1.2 s
    for (let t = 0; t < 1.25; t += 0.05) g.tick(0.05);
    g.state.aimTargetId = 'mob:x';
    expect(autoRefire(g.state)).toBe(true);
    const s = game('sling');
    expect(canRecharge(s.state)).toBe(false); // K2: standing still — the next spin waits for a new press
    run(s);
    expect(canRecharge(s.state)).toBe(true);
    s.command({ type: 'aim', on: true });
    expect(canRecharge(s.state)).toBe(false); // already spinning
  });
});
