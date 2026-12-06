// COMBAT RANGED-1 R1 — the sling spins (shared/combat/sling-spin.ts, docs/combat/RANGED-1.md §3).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { spawnMob } from '../shared/combat/mobs.ts';
import { HIT_AMOUNT } from '../shared/combat/bosses.ts';
import {
  SLING, addPractice, inPerfect, masteryOf, moveSpread, mulberry32, perfectWidth, shotSeed, slingRelease, spinCharge, spreadVelocity, stonesOf,
} from '../shared/combat/sling-spin.ts';
import { slingInput } from '../client/src/combat/sling-input.ts';
import type { GameEvent, GameState, Projectile } from '../shared/types.ts';

function game(mode: 'family' | 'classic' | 'hardcore') {
  const g = createGame({ seed: 9 });
  if (mode !== 'family') g.command({ type: 'setFamily', on: false });
  else g.state.familyMode = true;
  if (mode === 'hardcore') {
    g.state.parental.hardcoreUnlocked = true;
    (g.state as GameState & { hardcore?: boolean }).hardcore = true;
  }
  g.state.inventory.push({ id: 'sling', qty: 1 } as never);
  g.command({ type: 'setHotbarItem', slot: 3, itemId: 'sling' });
  g.drainEvents();
  return g;
}
/** Spin for t seconds and release; returns the stone (or undefined) and the events. */
function spinAndThrow(g: ReturnType<typeof game>, t: number) {
  g.command({ type: 'aim', on: true });
  for (let s = 0; s < t - 1e-9; s += 0.05) g.tick(Math.min(0.05, t - s));
  g.drainEvents();
  const ids = new Set(g.state.projectiles.map((q) => q.id));
  g.command({ type: 'fire' });
  g.command({ type: 'aim', on: false });
  const ev = g.drainEvents();
  return { pr: g.state.projectiles.find((q) => !ids.has(q.id)), ev };
}
const deg = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  (Math.acos(Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z)))) * 180) / Math.PI;

describe('RANGED-1 R1 sling spin — the numbers (docs §3)', () => {
  it('spin charge: 0 below 0.4 s, 1 at 1.4 s, linear between', () => {
    expect(spinCharge(-1)).toBe(0);
    expect(spinCharge(0.4)).toBe(0);
    expect(spinCharge(0.9)).toBeCloseTo(0.5, 9);
    expect(spinCharge(1.4)).toBe(1);
    expect(spinCharge(3)).toBe(1);
  });

  it('mastery: 0 for a new member, 0.375 after 40 practice points (75 % share), never above 1', () => {
    const g = game('classic');
    const me = g.state.activeId;
    expect(masteryOf(g.state, me, 'sling')).toBe(0);
    addPractice(g.state, me, 'sling', 40);
    expect(masteryOf(g.state, me, 'sling')).toBeCloseTo(0.375, 9);
    expect(masteryOf(g.state, me, 'sling', 5)).toBeCloseTo(0.625, 9);
    addPractice(g.state, me, 'sling', 1e9);
    expect(masteryOf(g.state, me, 'sling', 5)).toBeLessThanOrEqual(1);
    expect(masteryOf(g.state, 'someone-else', 'sling')).toBe(0);
  });

  it('the release table: m 0 → 23.6 m/s, 4°; m 1 → 30 m/s, 1°; high mastery hits harder', () => {
    const g = game('classic');
    const me = g.state.activeId;
    const low = slingRelease(g.state, me, 1.4);
    expect(low.speed).toBeCloseTo(23.6, 6);
    expect(low.spread).toBeCloseTo(4, 6);
    addPractice(g.state, me, 'sling', 1e12);
    const high = slingRelease(g.state, me, 1.4, 0);
    // practice alone tops out at 0.75 (the skill rank gives the rest)
    expect(high.m).toBeCloseTo(0.75, 6);
    expect(high.spread).toBeLessThan(low.spread / 2);
    expect(high.speed).toBeGreaterThan(low.speed);
    expect(high.mul).toBeGreaterThan(low.mul * 1.5);
  });

  it('perfect window: once per cord loop after 0.9 s, wider with mastery; faster and half the cone', () => {
    expect(inPerfect(0.85, 1)).toBe(false);
    expect(inPerfect(0.9, 0)).toBe(true);
    expect(inPerfect(0.9 + perfectWidth(0) + 0.001, 0)).toBe(false);
    expect(inPerfect(0.9 + perfectWidth(0) + 0.001, 1)).toBe(true);
    expect(inPerfect(0.9 + SLING.loop + 0.01, 0)).toBe(true); // next loop
    const g = game('classic');
    const me = g.state.activeId;
    const ok = slingRelease(g.state, me, 0.9 + 2 * SLING.loop + 0.01);
    const miss = slingRelease(g.state, me, 0.9 + 2 * SLING.loop + 0.2);
    expect(ok.perfect).toBe(true);
    expect(miss.perfect).toBe(false);
    expect(ok.spread).toBeCloseTo(miss.spread * 0.5, 6);
  });

  it('moving widens the cone: at most +35 % Family / Classic, +60 % Hardcore; never blocks', () => {
    const f = game('family');
    const c = game('classic');
    const h = game('hardcore');
    expect(moveSpread(f.state, 0)).toBe(1);
    expect(moveSpread(f.state, 99)).toBeCloseTo(1.35, 9);
    expect(moveSpread(c.state, 99)).toBeCloseTo(1.35, 9);
    expect(moveSpread(h.state, 99)).toBeCloseTo(1.6, 9);
    expect(moveSpread(h.state, 1.05)).toBeCloseTo(1.3, 9); // half the aiming speed = half the penalty
  });

  it('the cone: seeded (same world + shot = same stone), keeps the speed, never past the half-cone, spreads around', () => {
    const v = { x: 0, y: 2, z: 25 };
    const a = spreadVelocity(v, 4, mulberry32(shotSeed(9, 1)));
    const b = spreadVelocity(v, 4, mulberry32(shotSeed(9, 1)));
    expect(a).toEqual(b);
    expect(Math.hypot(a.x, a.y, a.z)).toBeCloseTo(Math.hypot(v.x, v.y, v.z), 6);
    let maxOff = 0;
    let sum = 0;
    let left = 0;
    for (let n = 0; n < 400; n++) {
      const s = spreadVelocity(v, 4, mulberry32(shotSeed(9, n)));
      const o = deg(s, v);
      maxOff = Math.max(maxOff, o);
      sum += o;
      if (s.x < 0) left++;
    }
    expect(maxOff).toBeLessThanOrEqual(4 + 1e-9);
    expect(sum / 400).toBeGreaterThan(0.7); // σ = 2°: mean offset ≈ 2.5°
    expect(sum / 400).toBeLessThan(3.2);
    expect(left).toBeGreaterThan(150);
    expect(left).toBeLessThan(250);
  });
});

describe('RANGED-1 R1 sling spin — in the game', () => {
  it('hold to spin, release to throw: a longer spin throws faster; under 0.4 s nothing is thrown or spent', () => {
    const g = game('classic');
    g.state.inventory.push({ id: 'stone', qty: 5 } as never);
    const short = spinAndThrow(g, 0.2);
    expect(short.pr).toBeUndefined();
    expect(stonesOf(g.state)).toBeGreaterThanOrEqual(5);
    const before = stonesOf(g.state);
    g.tick(1.1); // reload
    const weak = spinAndThrow(g, 0.5);
    g.tick(1.1);
    const strong = spinAndThrow(g, 1.4);
    expect(weak.pr?.sling).toBe(1);
    expect(strong.pr?.sling).toBe(1);
    const sp = (p: Projectile) => Math.hypot(p.vx, p.vy, p.vz);
    expect(sp(strong.pr!)).toBeGreaterThan(sp(weak.pr!) + 5);
    expect(strong.pr!.pw!).toBeGreaterThan(weak.pr!.pw!);
    expect(stonesOf(g.state)).toBe(before - 2);
    const rel = strong.ev.find((e) => e.type === 'fx' && e.name === 'sling:release') as GameEvent & { p: number };
    expect(rel.p).toBe(1);
  });

  it('Classic / Hardcore: no stones = no throw and a "no stones" toast (the sling is not worn)', () => {
    const g = game('hardcore');
    g.state.inventory = g.state.inventory.filter((r) => r.id !== 'stone');
    const r = spinAndThrow(g, 1);
    expect(r.pr).toBeUndefined();
    expect(r.ev.some((e) => e.type === 'toast' && e.key === 'toast.no_stones')).toBe(true);
  });

  it('Family: the sling spins and throws with free stones; never the "family safe" refusal', () => {
    const g = game('family');
    g.state.inventory = g.state.inventory.filter((r) => r.id !== 'stone');
    const r = spinAndThrow(g, 1.2);
    expect(r.pr?.sling).toBe(1);
    expect(r.ev.some((e) => e.type === 'toast' && (e.key === 'toast.family_safe' || e.key === 'toast.no_stones'))).toBe(false);
  });

  it('Family: a stone staggers a mob briefly and calms at half strength; nobody is harmed', () => {
    const g = game('family');
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const m = spawnMob(g.state, 'touched_wolf', p.x + 30, p.z + 30, env)!;
    const before = m.bar;
    const hp = g.state.vitals.hp;
    const rel = slingRelease(g.state, g.state.activeId, 1.4);
    g.state.projectiles.push({ id: 'prjF', kind: 'dart', sling: 1, pw: rel.mul, owner: g.state.activeId, x: m.x, y: m.y + 0.6, z: m.z, vx: 0, vy: 0, vz: 0, life: 2 });
    g.tick(0.016);
    expect(m.mode).toBe('stagger');
    expect(before - m.bar).toBeCloseTo((HIT_AMOUNT.sling ?? 20) * rel.mul, 6);
    expect(rel.mul).toBeCloseTo(0.5 * 0.7, 6); // full spin, m 0, Family half
    expect(g.state.vitals.hp).toBe(hp);
    for (let i = 0; i < 16; i++) g.tick(0.05); // 0.8 s later the stagger is over
    expect(m.mode).not.toBe('stagger');
  });

  it('a stone that lands is practice for its thrower (+1), each throw +0.25', () => {
    const g = game('classic');
    g.state.inventory.push({ id: 'stone', qty: 5 } as never);
    const me = g.state.activeId;
    spinAndThrow(g, 1);
    const afterThrow = masteryOf(g.state, me, 'sling');
    expect(afterThrow).toBeGreaterThan(0);
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const m = spawnMob(g.state, 'touched_boar', p.x + 30, p.z - 30, env)!;
    g.state.projectiles.push({ id: 'prjP', kind: 'dart', sling: 1, pw: 1, owner: me, x: m.x, y: m.y + 0.6, z: m.z, vx: 0, vy: 0, vz: 0, life: 2 });
    g.tick(0.016);
    expect(masteryOf(g.state, me, 'sling')).toBeCloseTo(0.75 * (1.25 / 41.25), 9);
  });

  it('old saves and old stones: no practice table = mastery 0, a stone without pw hits for the plain sling amount', () => {
    const g = game('classic');
    expect((g.state.combat as { practice?: unknown } | undefined)?.practice).toBeUndefined();
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const m = spawnMob(g.state, 'touched_wolf', p.x + 30, p.z + 30, env)!;
    const before = m.bar;
    g.state.projectiles.push({ id: 'prjO', kind: 'dart', sling: 1, x: m.x, y: m.y + 0.6, z: m.z, vx: 0, vy: 0, vz: 0, life: 2 });
    g.tick(0.016);
    expect(before - m.bar).toBe(HIT_AMOUNT.sling);
  });
});

describe('RANGED-1 R1 hold Fire = spin (client input, pure)', () => {
  it('Fire down spins, Fire up throws then ends the aim; other tools and open panels do nothing', () => {
    expect(slingInput(false, true, true, false, false)).toEqual([{ type: 'aim', on: true }]);
    expect(slingInput(true, true, true, true, false)).toEqual([]);
    expect(slingInput(true, false, true, true, false)).toEqual([{ type: 'fire' }, { type: 'aim', on: false }]);
    expect(slingInput(false, true, false, false, false)).toEqual([]);
    expect(slingInput(false, true, true, false, true)).toEqual([]);
    // a panel opened mid-spin: the spin is dropped, nothing thrown
    expect(slingInput(true, false, true, true, true)).toEqual([{ type: 'aim', on: false }]);
  });
});
