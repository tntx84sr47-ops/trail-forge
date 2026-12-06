/* COMBAT — sling stones. A sling shot used to fly as a sleep dart (dart numbers, could capture animals). Now it is a stone:
   mobs take the sling hit (gentle in Classic, harm in Hardcore via hitMobAt), animals are only scared — never captured. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { spawnMob } from '../shared/combat/mobs.ts';
import { HIT_AMOUNT } from '../shared/combat/bosses.ts';
import { captureRecords } from '../shared/combat/capture.ts';
import type { GameEvent, Projectile } from '../shared/types.ts';

function classic() {
  const g = createGame({ seed: 9 });
  g.command({ type: 'setFamily', on: false });
  g.drainEvents();
  return g;
}
const stoneAt = (x: number, y: number, z: number): Projectile => ({ id: 'prjS', kind: 'dart', sling: 1, x, y, z, vx: 0, vy: 0, vz: 0, life: 2 });

describe('sling stones', () => {
  it('fire with an aimed sling launches a stone, not a sleep dart', () => {
    const g = classic();
    g.state.inventory.push({ id: 'sling', qty: 1 } as never);
    g.command({ type: 'setHotbarItem', slot: 3, itemId: 'sling' });
    g.command({ type: 'aim', on: true });
    g.tick(0.4); // P0-4: drawn before the throw
    g.command({ type: 'fire' });
    const pr = g.state.projectiles.at(-1)!;
    expect(pr.sling).toBe(1);
  });

  it('a stone hitting an animal scares it and never captures it (no record, no score, no album)', () => {
    const g = classic();
    const a = g.state.animals.find((x) => !x.dead)!;
    a.fear = 0;
    const score = g.state.captureScore;
    const album = g.state.album.length;
    g.state.projectiles.push(stoneAt(a.x, a.y + 0.6, a.z));
    g.tick(0.016);
    expect(g.state.projectiles.some((p) => p.id === 'prjS')).toBe(false);
    expect(a.fear).toBeGreaterThan(2); // set to 3, the animal AI already started to calm down this tick
    expect(captureRecords(g.state)[a.id]).toBeUndefined();
    expect(g.state.captureScore).toBe(score);
    expect(g.state.album.length).toBe(album);
    expect(a.dead).toBeFalsy();
  });

  it('a stone uses the sling hit on a mob (Classic: calm bar; no dart numbers)', () => {
    const g = classic();
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const m = spawnMob(g.state, 'touched_wolf', p.x + 30, p.z + 30, env)!;
    const before = m.bar;
    const hpBefore = g.state.vitals.hp;
    g.state.projectiles.push(stoneAt(m.x, m.y + 0.6, m.z));
    g.tick(0.016);
    expect(g.state.projectiles.some((q) => q.id === 'prjS')).toBe(false);
    expect(m.bar).toBeLessThan(before);
    expect(before - m.bar).toBeLessThan(HIT_AMOUNT.dart!); // not the dart amount
    expect(g.state.vitals.hp).toBe(hpBefore);
  });

  it('a stone that hits nothing lands and disappears quietly (no "miss" toast)', () => {
    const g = classic();
    const p = g.state.player.position;
    g.state.projectiles.push(stoneAt(p.x + 200, g.heightAt(p.x + 200, p.z) - 1, p.z));
    g.tick(0.016);
    expect(g.state.projectiles.some((q) => q.id === 'prjS')).toBe(false);
    expect(g.drainEvents().some((e) => e.type === 'toast' && (e as { key: string }).key === 'toast.miss')).toBe(false);
  });
});
