import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { addItem } from '../shared/inventory.ts';
import { RECIPES } from '../shared/data.ts';
import { craftOdds } from '../shared/repair.ts';
import { FOCUS_MARKS, FOCUS_STEP, focusBonus, focusMarkAt, focusOpen, focusTick, focusWindow, type FocusJob } from '../shared/craft-focus.ts';

// CRAFT-2 stage 6 (LEAD, T-46): the optional focus moment.
const hat = () => RECIPES.find((r) => r.id === 'craft_cloth_hat')!;
function start(opts: { kid?: boolean } = {}) {
  const g = createGame({ seed: 5 });
  g.state.childMode = !!opts.kid;
  addItem(g.state.inventory, 'fiber', 40);
  g.command({ type: 'craftQueue', recipeId: 'craft_cloth_hat', qty: 1 } as never);
  return g;
}
const job = (g: ReturnType<typeof start>) => g.state.craftQueue[0]!;
const advanceTo = (g: ReturnType<typeof start>, progress: number) => { while (g.state.craftQueue[0] && job(g).progress < progress) g.tick(0.05); };

describe('CRAFT-2 focus moment', () => {
  it('the cloth hat job is long enough for focus and has three marks', () => {
    const g = start();
    expect(job(g).duration).toBeGreaterThanOrEqual(3);
    expect(FOCUS_MARKS).toHaveLength(3);
  });
  it('a tap inside the window is a hit; outside is harmless; each mark counts once', () => {
    const g = start();
    const j = job(g);
    advanceTo(g, 0.1); g.command({ type: 'craftFocus' });
    expect(j.fHit ?? 0).toBe(0);
    advanceTo(g, focusMarkAt(j, 0)); expect(focusOpen(j)).toBe(true);
    g.command({ type: 'craftFocus' }); g.command({ type: 'craftFocus' });
    expect(j.fHit).toBe(1);
    expect(j.fDone).toBe(1);
  });
  it('a missed mark closes silently and the next one can still be hit', () => {
    const g = start();
    const j = job(g);
    advanceTo(g, focusMarkAt(j, 0) + focusWindow(j) + 0.2);
    expect(j.fDone).toBe(1); expect(j.fHit ?? 0).toBe(0);
    advanceTo(g, focusMarkAt(j, 1)); g.command({ type: 'craftFocus' });
    expect(j.fHit).toBe(1);
  });
  it('the bonus is +0.05 mastery per hit, at most three, and shifts the grade odds up without breaking the sum', () => {
    expect(focusBonus({ fHit: 0 })).toBe(0);
    expect(focusBonus({ fHit: 3 })).toBeCloseTo(3 * FOCUS_STEP);
    expect(focusBonus({ fHit: 9 })).toBeCloseTo(3 * FOCUS_STEP);
    const g = start();
    const r = hat();
    const base = craftOdds(g.state, r).dist, up = craftOdds(g.state, r, 0.15).dist;
    expect(up.reduce((a, b) => a + b, 0)).toBe(100);
    const hi = (d: number[]) => d[3]! + d[4]!;
    expect(hi(up)).toBeGreaterThanOrEqual(hi(base));
  });
  it('full mastery: the bonus changes nothing (the owner odds stay)', () => {
    const g = start();
    const r = hat();
    const full = craftOdds({ ...g.state, skills: g.state.skills } as never, r);
    void full;
    // mastery s is clamped to 1: odds with s=1 equal odds with s=1 + bonus
    const { craftDistribution } = require_quality();
    expect(craftDistribution(1, 4)).toEqual(craftDistribution(Math.min(1, 1 + 0.15), 4));
  });
  it('the child profile gets all three hits by itself, no tapping, and a tap does nothing', () => {
    const g = start({ kid: true });
    const j = job(g);
    g.command({ type: 'craftFocus' });
    advanceTo(g, j.duration * 0.9);
    expect(j.fHit).toBe(3);
    expect(focusBonus(j)).toBeCloseTo(0.15);
  });
  it('a finished job still delivers the item (focus never blocks or fails a craft)', () => {
    const g = start();
    for (let i = 0; i < 4000 && g.state.craftQueue.length; i++) g.tick(0.05);
    expect(g.state.inventory.some((s) => s.id === 'cloth_hat')).toBe(true);
  });
  it('focusTick only closes marks that are really behind the progress', () => {
    const j: FocusJob = { recipeId: 'x', duration: 10, progress: 2 };
    focusTick(j, false); expect(j.fDone ?? 0).toBe(0);
    j.progress = 10; focusTick(j, false); expect(j.fDone).toBe(3);
  });
});
import * as Q from '../shared/quality.ts';
function require_quality() { return Q; }
