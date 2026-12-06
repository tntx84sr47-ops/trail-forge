// COMBAT RANGED-1 R2 — the short bow: draw, hold to steady, loose (shared/combat/bow-draw.ts, docs/combat/RANGED-1.md §4).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { spawnMob } from '../shared/combat/mobs.ts';
import { HIT_AMOUNT } from '../shared/combat/bosses.ts';
import { BOW, arrowsOf, bowRelease, drawFrac, fullDraw, shakeAfter, steadiness } from '../shared/combat/bow-draw.ts';
import { addPractice, masteryOf } from '../shared/combat/sling-spin.ts';
import type { GameEvent, GameState, Projectile } from '../shared/types.ts';

function game(mode: 'family' | 'classic' | 'hardcore') {
  const g = createGame({ seed: 11 });
  if (mode !== 'family') g.command({ type: 'setFamily', on: false });
  else g.state.familyMode = true;
  if (mode === 'hardcore') {
    g.state.parental.hardcoreUnlocked = true;
    (g.state as GameState & { hardcore?: boolean }).hardcore = true;
  }
  g.state.hotbar[g.state.hotbarIndex] = 'bow' as never; // ITEMS has no `bow` item yet (requested)
  // ITEMS R-I1: the arrows exist now, so the quiver counts them outside Family; give both kinds
  for (const id of ['arrow', 'blunt_arrow']) g.state.inventory.push({ id, qty: 30 } as never);
  g.drainEvents();
  return g;
}
function drawAndLoose(g: ReturnType<typeof game>, t: number) {
  g.command({ type: 'aim', on: true });
  for (let s = 0; s < t - 1e-9; s += 0.05) g.tick(Math.min(0.05, t - s));
  g.drainEvents();
  const ids = new Set(g.state.projectiles.map((q) => q.id));
  g.command({ type: 'fire' });
  g.command({ type: 'aim', on: false });
  const ev = g.drainEvents();
  return { pr: g.state.projectiles.find((q) => !ids.has(q.id)) as Projectile | undefined, ev };
}
const arrowAt = (x: number, y: number, z: number, o: Partial<Projectile> = {}): Projectile => ({ id: 'prjA', kind: 'dart', tool: 'bow', x, y, z, vx: 0, vy: 0, vz: 0, life: 2, ...o });

describe('RANGED-1 R2 bow — the numbers (docs §4)', () => {
  it('full draw 0.9 s at mastery 0, 0.5 s at mastery 1; draw fraction grows linearly', () => {
    expect(fullDraw(0)).toBeCloseTo(0.9, 9);
    expect(fullDraw(1)).toBeCloseTo(0.5, 9);
    expect(drawFrac(0.45, 0)).toBeCloseTo(0.5, 9);
    expect(drawFrac(5, 0)).toBe(1);
  });

  it('holding steadies: ×1 while drawing, ×0.5 after 0.8 s at full draw, then the arm shakes up to ×1.5', () => {
    expect(steadiness(0.5, 0)).toBe(1);
    expect(steadiness(0.9 + 0.4, 0)).toBeCloseTo(0.75, 9);
    expect(steadiness(0.9 + 0.8, 0)).toBeCloseTo(0.5, 9);
    expect(steadiness(0.9 + shakeAfter(0) - 0.01, 0)).toBeCloseTo(0.5, 9);
    expect(steadiness(0.9 + shakeAfter(0) + 1, 0)).toBeCloseTo(0.9, 9);
    expect(steadiness(0.9 + shakeAfter(0) + 60, 0)).toBe(BOW.shakeMax);
    expect(shakeAfter(1)).toBeCloseTo(4, 9); // a master holds longer
  });

  it('the table: m 0 full draw → 34 m/s, 3°; steady halves it; mastery hits harder and tighter', () => {
    const g = game('hardcore');
    const me = g.state.activeId;
    const full = bowRelease(g.state, me, 0.9);
    expect(full.speed).toBeCloseTo(34, 6);
    expect(full.spread).toBeCloseTo(3, 6);
    expect(full.mul).toBeCloseTo(0.7, 6);
    const steady = bowRelease(g.state, me, 1.8);
    expect(steady.spread).toBeCloseTo(1.5, 6);
    addPractice(g.state, me, 'bow', 1e12);
    const pro = bowRelease(g.state, me, 1.8);
    expect(pro.spread).toBeLessThan(steady.spread / 2);
    expect(pro.speed).toBeGreaterThan(full.speed);
    expect(pro.mul).toBeGreaterThan(full.mul * 1.5);
    expect(masteryOf(g.state, me, 'sling')).toBe(0); // practice is per weapon
  });
});

describe('RANGED-1 R2 bow — in the game', () => {
  it('hold to draw, release to loose: a fuller draw shoots faster; under 0.3 of the draw nothing is shot', () => {
    const g = game('hardcore');
    const early = drawAndLoose(g, 0.2);
    expect(early.pr).toBeUndefined();
    g.tick(1);
    const half = drawAndLoose(g, 0.45);
    g.tick(1);
    const full = drawAndLoose(g, 1.0);
    expect(half.pr?.tool).toBe('bow');
    expect(full.pr?.tool).toBe('bow');
    const sp = (p: Projectile) => Math.hypot(p.vx, p.vy, p.vz);
    expect(sp(full.pr!)).toBeGreaterThan(sp(half.pr!) + 5);
    expect(full.pr!.pw!).toBeGreaterThan(half.pr!.pw!);
    expect(full.pr!.sling).toBeUndefined();
    expect(full.ev.some((e) => e.type === 'fx' && e.name === 'bow:loose')).toBe(true);
  });

  it('Hardcore: an arrow harms a mob by draw × mastery; it never captures an animal, only scares it', () => {
    const g = game('hardcore');
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const m = spawnMob(g.state, 'touched_boar', p.x + 30, p.z + 30, env)!;
    const before = m.bar;
    g.state.projectiles.push(arrowAt(m.x, m.y + 0.6, m.z, { pw: 0.7, owner: g.state.activeId }));
    g.tick(0.016);
    expect(before - m.bar).toBeCloseTo((HIT_AMOUNT.bow ?? 32) * 0.7, 6);
    const a = g.state.animals.find((x) => !x.dead)!;
    a.fear = 0;
    const album = g.state.album.length;
    g.state.projectiles.push(arrowAt(a.x, a.y + 0.6, a.z, { id: 'prjB' }));
    g.tick(0.016);
    expect(a.fear).toBeGreaterThan(2);
    expect(a.dead).toBeFalsy();
    expect(g.state.album.length).toBe(album);
  });

  it('Family: blunt arrows — the bow draws and looses, a hit staggers + calms at 0.6×, nobody is harmed', () => {
    const g = game('family');
    const r = drawAndLoose(g, 1.0);
    expect(r.pr?.tool).toBe('bow');
    expect(r.ev.some((e) => e.type === 'toast' && e.key === 'toast.family_safe')).toBe(false);
    expect(r.pr!.pw!).toBeCloseTo(0.7 * 0.6, 6);
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const m = spawnMob(g.state, 'touched_wolf', p.x + 30, p.z + 30, env)!;
    const before = m.bar;
    const hp = g.state.vitals.hp;
    g.state.projectiles.push(arrowAt(m.x, m.y + 0.6, m.z, { pw: 0.42 }));
    g.tick(0.016);
    expect(m.mode).toBe('stagger');
    expect(before - m.bar).toBeCloseTo((HIT_AMOUNT.bow ?? 32) * 0.42, 6);
    expect(g.state.vitals.hp).toBe(hp);
  });

  it('Classic: a blunt arrow calms (tiredness bar), never harms (hitMobAt keeps bows Hardcore-only)', () => {
    const g = game('classic');
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const m = spawnMob(g.state, 'touched_wolf', p.x + 30, p.z + 30, env)!;
    const before = m.bar;
    g.state.projectiles.push(arrowAt(m.x, m.y + 0.6, m.z, { pw: 1 }));
    g.tick(0.016);
    expect(m.bar).toBeLessThan(before);
    expect(m.mode).not.toBe('stagger'); // stagger is the Family touch
  });

  it('quiver: counts and spends blunt arrows in Classic (ITEMS R-I1), always free in Family; a landed arrow is practice', () => {
    const g = game('classic');
    expect(arrowsOf(g.state)).toBe(30);
    expect(arrowsOf(game('family').state)).toBe(Infinity);
    const me = g.state.activeId;
    drawAndLoose(g, 1);
    expect(arrowsOf(g.state)).toBe(29);
    expect(masteryOf(g.state, me, 'bow')).toBeGreaterThan(0);
    const before = masteryOf(g.state, me, 'bow');
    const p = g.state.player.position;
    const env = { events: [] as GameEvent[], heightAt: g.heightAt };
    const m = spawnMob(g.state, 'touched_boar', p.x + 30, p.z - 30, env)!;
    g.state.projectiles.push(arrowAt(m.x, m.y + 0.6, m.z, { pw: 1, owner: me, id: 'prjP' }));
    g.tick(0.016);
    expect(masteryOf(g.state, me, 'bow')).toBeGreaterThan(before);
  });
});
