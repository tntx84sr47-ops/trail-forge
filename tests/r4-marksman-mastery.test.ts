/* COMBAT RANGED-1 R4: the ITEMS marksman rank (skills.ts rangedRank) now feeds masteryOf by default, so a learned rank
   really tightens the sling cone, widens the perfect window and shortens the bow's full draw, with no practice. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { masteryOf, slingRelease, perfectWidth, addPractice } from '../shared/combat/sling-spin.ts';
import { fullDraw } from '../shared/combat/bow-draw.ts';
import { rangedRank } from '../shared/skills.ts';

function ranked(rank: number) {
  const g = createGame({ seed: 21 });
  g.tick(0.1);
  g.state.vitals.level = 30;
  for (let i = 0; i < rank; i++) expect(g.command({ type: 'spendSkill', branch: 'marksman' } as never)).toBe(true);
  return g;
}

describe('RANGED-1 R4: marksman rank → mastery', () => {
  it('rank 0 (old saves) = mastery from practice only, as before', () => {
    const g = ranked(0);
    const pid = g.state.activeId;
    expect(masteryOf(g.state, pid, 'sling')).toBe(0);
    addPractice(g.state, pid, 'sling', 40);
    expect(masteryOf(g.state, pid, 'sling')).toBeCloseTo(0.375, 9);
  });

  it('rank 5 adds the 25 % skill share to sling and bow, not to other tools', () => {
    const g = ranked(5);
    const pid = g.state.activeId;
    expect(rangedRank(g.state, pid, 'sling')).toBe(5);
    expect(masteryOf(g.state, pid, 'sling')).toBeCloseTo(0.25, 9);
    expect(masteryOf(g.state, pid, 'bow')).toBeCloseTo(0.25, 9);
    expect(masteryOf(g.state, pid, 'net')).toBe(0);
    addPractice(g.state, pid, 'sling', 1e9);
    expect(masteryOf(g.state, pid, 'sling')).toBeCloseTo(1, 6); // capped at 1
    expect(masteryOf(g.state, pid, 'sling', 0)).toBeCloseTo(0.75, 6); // an explicit rank still wins
  });

  it('the rank is felt in the shot: tighter cone, wider perfect window, shorter full draw', () => {
    const a = ranked(0);
    const b = ranked(5);
    const ra = slingRelease(a.state, a.state.activeId, 1.0);
    const rb = slingRelease(b.state, b.state.activeId, 1.0);
    expect(rb.spread).toBeLessThan(ra.spread);
    expect(rb.speed).toBeGreaterThan(ra.speed);
    expect(perfectWidth(masteryOf(b.state, b.state.activeId, 'sling'))).toBeGreaterThan(perfectWidth(0));
    expect(fullDraw(masteryOf(b.state, b.state.activeId, 'bow'))).toBeLessThan(fullDraw(0));
  });
});
