// COMBAT K8c — the crossbow fires (shared/combat/crossbow.ts): Hardcore only, no draw, 2.6 s reload, flat fast bolt, small
// cone, bolts spent once ITEMS has them. Family / Classic refuse it (it harms); animals are only scared.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { spawnMob } from '../shared/combat/mobs.ts';
import { HIT_AMOUNT } from '../shared/combat/bosses.ts';
import { BOLT, CROSSBOW, boltsOf, crossbowLive, isCrossbow } from '../shared/combat/crossbow.ts';
import { ITEMS } from '../shared/data.ts';
import rangedJson from '../data/ranged.json';
import type { GameEvent, GameState, Projectile } from '../shared/types.ts';

function game(mode: 'family' | 'classic' | 'hardcore') {
  const g = createGame({ seed: 11 });
  if (mode !== 'family') g.command({ type: 'setFamily', on: false });
  else g.state.familyMode = true;
  if (mode === 'hardcore') {
    g.state.parental.hardcoreUnlocked = true;
    (g.state as GameState & { hardcore?: boolean }).hardcore = true;
  }
  g.state.hotbar[g.state.hotbarIndex] = 'crossbow' as never; // ITEMS ships the item once it fires (their ask)
  g.drainEvents();
  return g;
}
function shoot(g: ReturnType<typeof game>) {
  g.command({ type: 'aim', on: true });
  g.tick(0.05);
  g.drainEvents();
  const ids = new Set(g.state.projectiles.map((q) => q.id));
  g.command({ type: 'fire' });
  g.command({ type: 'aim', on: false });
  const ev = g.drainEvents();
  return { pr: g.state.projectiles.find((q) => !ids.has(q.id)) as Projectile | undefined, ev };
}
const boltAt = (x: number, y: number, z: number, o: Partial<Projectile> = {}): Projectile => ({ id: 'prjX', kind: 'dart', tool: 'crossbow', x, y, z, vx: 0, vy: 0, vz: 0, life: 2, ...o });

describe('K8c crossbow', () => {
  it('the numbers: no draw, 2.6 s reload, 55 m/s, hits 44 (vs bow 32), cone 0.8°', () => {
    const w = rangedJson.weapons.crossbow;
    expect(w.draw).toBe(0);
    expect(w.reload).toBe(2.6);
    expect(CROSSBOW.v).toBe(55);
    expect(HIT_AMOUNT.crossbow).toBe(44);
    expect(CROSSBOW.spread).toBeLessThan(rangedJson.charge.bow.spread0);
    expect(isCrossbow('crossbow') && !isCrossbow('bow')).toBe(true);
  });

  it('Hardcore: Aim + Fire shoots a bolt at once (no draw); the next one waits for the 2.6 s reload', () => {
    const g = game('hardcore');
    expect(crossbowLive(g.state, 'crossbow')).toBe(true);
    g.state.inventory.push({ id: BOLT, qty: 5 } as never); // bolts for the shots once ITEMS ships crossbow_bolt (I-E9)
    const a = shoot(g);
    expect(a.pr?.tool).toBe('crossbow');
    expect(Math.hypot(a.pr!.vx, a.pr!.vy, a.pr!.vz)).toBeCloseTo(55, 0);
    expect(a.ev.some((e) => e.type === 'fx' && (e as { name?: string }).name === 'crossbow:loose')).toBe(true);
    const b = shoot(g); // 0.05 s later: still spanning
    expect(b.pr).toBeUndefined();
    for (let s = 0; s < 2.6; s += 0.05) g.tick(0.05);
    expect(shoot(g).pr?.tool).toBe('crossbow');
  });

  it('Hardcore: a bolt harms a mob by 44 × grade; an animal is only scared, never killed or captured', () => {
    const g = game('hardcore');
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const m = spawnMob(g.state, 'touched_boar', p.x + 30, p.z + 30, env)!;
    const before = m.bar;
    g.state.projectiles.push(boltAt(m.x, m.y + 0.6, m.z, { pw: 1 }));
    g.tick(0.016);
    expect(before - m.bar).toBeCloseTo(44, 6);
    const an = g.state.animals.find((x) => !x.dead)!;
    an.fear = 0;
    const album = g.state.album.length;
    g.state.projectiles.push(boltAt(an.x, an.y + 0.6, an.z, { id: 'prjY' }));
    g.tick(0.016);
    expect(an.fear).toBeGreaterThan(2);
    expect(an.dead).toBeFalsy();
    expect(g.state.album.length).toBe(album);
  });

  for (const mode of ['family', 'classic'] as const) {
    it(`${mode}: the crossbow never shoots (it harms): no Aim, Fire refused with the family-safe toast, nothing spent`, () => {
      const g = game(mode);
      expect(crossbowLive(g.state, 'crossbow')).toBe(false);
      g.command({ type: 'aim', on: true });
      expect(g.state.player.aiming).toBe(false);
      g.state.player.aiming = true; // even if something forced the aim
      const n = g.state.projectiles.length;
      g.command({ type: 'fire' });
      expect(g.state.projectiles.length).toBe(n);
      expect(g.drainEvents().some((e) => e.type === 'toast' && e.key === 'toast.family_safe')).toBe(true);
      // a stray bolt in a gentle world harms nobody
      const p = g.state.player.position;
      const m = spawnMob(g.state, 'touched_wolf', p.x + 30, p.z + 30, { events: [], heightAt: g.heightAt })!;
      const before = m.bar;
      g.state.projectiles.push(boltAt(m.x, m.y + 0.6, m.z, { pw: 1 }));
      g.tick(0.016);
      expect(m.bar).toBe(before);
    });
  }

  it('bolts: free until ITEMS adds the item; then one is spent per shot and none left = toast, no shot', () => {
    const g = game('hardcore');
    if (!(BOLT in ITEMS)) {
      expect(boltsOf(g.state)).toBe(Infinity);
      return;
    }
    g.state.inventory.push({ id: BOLT, qty: 1 } as never);
    expect(shoot(g).pr).toBeDefined();
    expect(boltsOf(g.state)).toBe(0);
    for (let s = 0; s < 2.7; s += 0.05) g.tick(0.05);
    const r = shoot(g);
    expect(r.pr).toBeUndefined();
    expect(r.ev.some((e) => e.type === 'toast' && e.key === 'toast.no_bolts')).toBe(true);
  });
});
