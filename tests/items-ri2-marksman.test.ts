/**
 * ITEMS RANGED-1 R-I2 — the marksman track (sling + bow ranks 0..5, docs/combat/RANGED-1.md §2) for COMBAT's mastery:
 *  - an old save has no marksman → rank 0; the rank is saved and survives a reload;
 *  - it is learned with the same skill points (spendSkill branch 'marksman'), capped at 5, refused without a free point;
 *    the point pool is shared with the K7 branches; a respec refunds it;
 *  - rangedRank(state, pid, tool) gives the rank for sling and bow only; rank 5 = the 25 % skill share of masteryOf.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { rangedRank, ranksOf, sanitizeSkills, skillPointsFree, spentPoints } from '../shared/skills.ts';
import { masteryOf } from '../shared/combat/sling-spin.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';

function withLevel(level: number) {
  const g = createGame({ seed: 21 });
  g.tick(0.1);
  g.state.vitals.level = level;
  return g;
}
const spend = (g: ReturnType<typeof withLevel>, branch: string) => g.command({ type: 'spendSkill', branch } as never);

describe('RANGED-1 R-I2 marksman', () => {
  it('old saves read 0; sanitize keeps a valid rank and clamps junk', () => {
    const g = withLevel(1);
    expect(rangedRank(g.state, g.state.activeId, 'bow')).toBe(0);
    const s = sanitizeSkills({ hero: { builder: 1, marksman: 9 }, jacqueline: { marksman: 'x' } });
    expect(s.hero!.marksman).toBe(5);
    expect(s.jacqueline!.marksman).toBeUndefined();
  });

  it('learned with skill points, capped at 5, shares the pool with the other branches, refunded on respec', () => {
    const g = withLevel(7); // 6 points
    const me = g.state.player.id;
    expect(skillPointsFree(g.state, me)).toBe(6);
    for (let i = 0; i < 5; i++) expect(spend(g, 'marksman')).toBe(true);
    expect(spend(g, 'marksman')).toBe(false); // max rank
    expect(ranksOf(g.state, me).marksman).toBe(5);
    expect(spentPoints(ranksOf(g.state, me))).toBe(5);
    expect(skillPointsFree(g.state, me)).toBe(1);
    spend(g, 'builder');
    expect(ranksOf(g.state, me).builder).toBe(1);
    expect(spend(g, 'marksman')).toBe(false); // no point left (and max)
    expect(skillPointsFree(g.state, me)).toBe(0);
    g.command({ type: 'resetSkills' } as never);
    expect(ranksOf(g.state, me).marksman ?? 0).toBe(0);
    expect(skillPointsFree(g.state, me)).toBe(6);
  });

  it('no point → refused, nothing changes', () => {
    const g = withLevel(1);
    expect(spend(g, 'marksman')).toBe(false);
    expect(ranksOf(g.state, g.state.player.id).marksman ?? 0).toBe(0);
  });

  it('rangedRank: sling and bow only; rank 5 = the 25 % skill share of COMBAT mastery; saved across a reload', () => {
    const g = withLevel(6);
    for (let i = 0; i < 5; i++) spend(g, 'marksman');
    const pid = g.state.activeId;
    expect(rangedRank(g.state, pid, 'bow')).toBe(5);
    expect(rangedRank(g.state, pid, 'sling')).toBe(5);
    expect(rangedRank(g.state, pid, 'axe')).toBe(0);
    expect(masteryOf(g.state, pid, 'bow', rangedRank(g.state, pid, 'bow'))).toBeCloseTo(0.25, 9);
    expect(masteryOf(g.state, pid, 'bow')).toBeCloseTo(0.25, 9); // every COMBAT call site gets the rank by default
    expect(masteryOf(g.state, pid, 'sling')).toBeCloseTo(0.25, 9);
    const g2 = createGame({ seed: 21 });
    applySaveBlob(g2.state, deserializeSave(serializeState(g.state))!);
    expect(rangedRank(g2.state, g2.state.activeId, 'bow')).toBe(5);
  });
});
