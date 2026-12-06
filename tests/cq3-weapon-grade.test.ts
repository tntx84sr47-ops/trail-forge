/* COMBAT CQ3 stage 1: the held weapon's grade counts in combat (ITEMS effectMult, ×1.00..×1.22), never for broken
   tools, never adds (no inflation), Family scales calm only. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game } from '../shared/types.ts';
import { GRADE_EFFECT } from '../shared/quality.ts';
import { heldGradeMul } from '../shared/combat/gear-grade.ts';
import { meleeStrike } from '../shared/combat/strike.ts';
import { spawnMob } from '../shared/combat/mobs.ts';
import { slingThrow } from '../shared/combat/sling-spin.ts';

const hold = (g: Game, tool: string, grade: number, dur = 50) => {
  g.state.inventory = g.state.inventory.filter((r) => r.id !== tool);
  g.state.inventory.push({ id: tool as never, qty: 1, uid: 900 + grade, g: grade as never, dur, eq: 1 } as never);
  g.state.hotbar[0] = tool as never;
  g.state.hotbarIndex = 0;
};
/** Hardcore strike on a fresh boar 1.5 m ahead: hp lost. */
function strikeLoss(grade: number | null, dur = 50): number {
  const g = createGame({ seed: 4 });
  g.state.familyMode = false;
  g.state.parental.hardcoreUnlocked = true;
  if (grade === null) g.state.hotbar[0] = 'axe' as never, (g.state.hotbarIndex = 0);
  else hold(g, 'axe', grade, dur);
  const p = g.state.player.position;
  const e = { events: [] as never[], heightAt: g.heightAt };
  const m = spawnMob(g.state, 'touched_boar', p.x, p.z + 1.5, e)!;
  m.y = p.y;
  const hp0 = m.bar;
  meleeStrike(g.state, g.state.activeId, p, 0, 18, 1, e);
  return hp0 - m.bar;
}

describe('CQ3 weapon grade in combat', () => {
  it('heldGradeMul follows ITEMS GRADE_EFFECT; no instance = 1; broken = 1', () => {
    const g = createGame({ seed: 1 });
    expect(heldGradeMul(g.state, 'axe')).toBe(1);
    for (let gr = 0; gr < GRADE_EFFECT.length; gr++) {
      hold(g, 'axe', gr);
      expect(heldGradeMul(g.state, 'axe')).toBeCloseTo(GRADE_EFFECT[gr]!, 9);
    }
    hold(g, 'axe', 4, 0);
    expect(heldGradeMul(g.state, 'axe')).toBe(1);
  });

  it('Hardcore melee: a legendary axe hits ×1.22 of a common one; the starter axe = common', () => {
    const common = strikeLoss(0);
    const legendary = strikeLoss(4);
    expect(common).toBeGreaterThan(0);
    expect(legendary / common).toBeCloseTo(GRADE_EFFECT[4]!, 6);
    expect(strikeLoss(null)).toBeCloseTo(common, 6);
  });

  it('sling: the grade scales the throw power (Family: calm only)', () => {
    const throwWith = (grade: number) => {
      const g = createGame({ seed: 2 });
      g.state.familyMode = true;
      hold(g, 'sling', grade);
      return slingThrow(g.state, []).mul; // a fresh game each: the first throw adds practice
    };
    const a = throwWith(0);
    const b = throwWith(4);
    expect(b / a).toBeCloseTo(GRADE_EFFECT[4]!, 6);
  });

  it('no inflation: the grade factor is bounded by the ITEMS table (≤ ×1.25)', () => {
    expect(Math.max(...GRADE_EFFECT)).toBeLessThanOrEqual(1.25);
  });
});
