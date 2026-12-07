/**
 * ITEMS I-D3b — the bow is graded gear, and its grade really reaches COMBAT's shot (heldGradeMul reads the `eq` instance).
 * A crafted bow is the held instance when none was held; a second bow does not swap silently; equipTool switches;
 * an old plain bow row stays valid (grade factor 1), nothing removed.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RECIPES } from '../shared/data.ts';
import { craftOutput, isHoldable, toolInstance } from '../shared/repair.ts';
import { heldGradeMul } from '../shared/combat/gear-grade.ts';
import { effectMult, type Grade } from '../shared/quality.ts';
import type { GameEvent } from '../shared/types.ts';

const bowRecipe = RECIPES.find((r) => r.id === 'craft_bow')!;

describe('I-D3b graded bow', () => {
  it('bow is holdable as an instance; the sling (COMBAT wear test) and ammo are not', () => {
    expect(isHoldable('bow')).toBe(true);
    expect(isHoldable('axe')).toBe(true);
    expect(isHoldable('sling')).toBe(true); // ==== COMBAT ==== K9: the sling is graded gear now (ITEMS I-D3b invitation; COMBAT wear test b1-throw-wear unchanged)
    expect(isHoldable('arrow')).toBe(false);
  });

  it('the first crafted bow is held and its grade scales the shot; a second bow waits for an explicit equip', () => {
    const g = createGame({ seed: 5 });
    const s = g.state;
    const ev: GameEvent[] = [];
    s.inventory = s.inventory.filter((r) => r.id !== 'bow');
    expect(heldGradeMul(s, 'bow')).toBe(1);
    craftOutput(s, bowRecipe, 1, 5, ev);
    const first = toolInstance(s, 'bow')!;
    expect(first).toBeDefined();
    expect(typeof first.g).toBe('number');
    expect(heldGradeMul(s, 'bow')).toBeCloseTo(effectMult(first.g as Grade, first.dur!), 6);
    s.craftSeq = (s.craftSeq ?? 0) + 1;
    s.simTime += 1;
    craftOutput(s, bowRecipe, 1, 5, ev);
    const bows = s.inventory.filter((r) => r.id === 'bow' && r.uid !== undefined);
    expect(bows.length).toBe(2);
    expect(bows.filter((r) => r.eq === 1).length).toBe(1);
    expect(toolInstance(s, 'bow')!.uid).toBe(first.uid);
    const second = bows.find((r) => r.uid !== first.uid)!;
    expect(g.command({ type: 'equipTool', uid: second.uid } as never) !== false).toBe(true);
    expect(toolInstance(s, 'bow')!.uid).toBe(second.uid);
    expect(bows.filter((r) => r.eq === 1).length).toBe(1);
  });

  it('an old plain bow row stays valid: no instance, grade factor 1', () => {
    const g = createGame({ seed: 6 });
    const s = g.state;
    s.inventory = s.inventory.filter((r) => r.id !== 'bow');
    s.inventory.push({ id: 'bow', qty: 1 });
    expect(toolInstance(s, 'bow')).toBeUndefined();
    expect(heldGradeMul(s, 'bow')).toBe(1);
  });
});
