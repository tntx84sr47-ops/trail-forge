// COMBAT K9 — the sling is graded gear (ITEMS I-D3b invitation): a crafted sling is a unique graded, repairable row, held
// as an instance, and its grade scales the throw (CQ3 heldGradeMul). An old plain sling row keeps working (factor 1),
// nothing removed; use-wear (b1-throw-wear) is unchanged; broken in Family still throws.
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RECIPES } from '../shared/data.ts';
import { craftOutput, isHoldable, toolInstance } from '../shared/repair.ts';
import { heldGradeMul } from '../shared/combat/gear-grade.ts';
import { effectMult, type Grade } from '../shared/quality.ts';
import type { GameEvent } from '../shared/types.ts';

const slingRecipe = RECIPES.find((r) => r.id === 'craft_sling')!;

describe('K9 graded sling', () => {
  it('a crafted sling is a graded, held instance and its grade scales the throw', () => {
    expect(isHoldable('sling')).toBe(true);
    const g = createGame({ seed: 5 });
    const s = g.state;
    const ev: GameEvent[] = [];
    s.inventory = s.inventory.filter((r) => r.id !== 'sling');
    craftOutput(s, slingRecipe, 1, 5, ev);
    const inst = toolInstance(s, 'sling')!;
    expect(inst).toBeDefined();
    expect(typeof inst.g).toBe('number');
    expect(inst.dur).toBeGreaterThan(0);
    expect(heldGradeMul(s, 'sling')).toBeCloseTo(effectMult(inst.g as Grade, inst.dur!), 6);
  });

  it('an old plain sling row stays valid: no instance, factor 1, and it still throws a stone', () => {
    const g = createGame({ seed: 6 });
    const s = g.state;
    g.command({ type: 'setFamily', on: false });
    s.inventory = s.inventory.filter((r) => r.id !== 'sling');
    s.inventory.push({ id: 'sling', qty: 1 });
    s.inventory.push({ id: 'stone', qty: 5 } as never);
    expect(toolInstance(s, 'sling')).toBeUndefined();
    expect(heldGradeMul(s, 'sling')).toBe(1);
    g.command({ type: 'setHotbarItem', slot: 2, itemId: 'sling' });
    g.command({ type: 'hotbar', slot: 2 });
    g.drainEvents();
    g.command({ type: 'aim', on: true });
    g.tick(1.0);
    const n = s.projectiles.length;
    g.command({ type: 'fire' });
    expect(s.projectiles.length).toBe(n + 1);
    expect(s.projectiles[s.projectiles.length - 1]!.sling).toBe(1);
  });

  it('a broken graded sling: refused in Classic, still throws in Family; never removed', () => {
    for (const family of [false, true]) {
      const g = createGame({ seed: 7 });
      const s = g.state;
      g.command({ type: 'setFamily', on: family });
      s.inventory = s.inventory.filter((r) => r.id !== 'sling');
      s.inventory.push({ id: 'sling', qty: 1, eq: 1, uid: 'u7777', g: 2, dur: 0 } as never);
      s.inventory.push({ id: 'stone', qty: 5 } as never);
      g.command({ type: 'setHotbarItem', slot: 2, itemId: 'sling' });
      g.command({ type: 'hotbar', slot: 2 });
      g.command({ type: 'aim', on: true });
      g.tick(1.0);
      const n = s.projectiles.length;
      g.command({ type: 'fire' });
      expect(s.projectiles.length, family ? 'Family: a broken sling still throws' : 'Classic: a broken sling is refused').toBe(family ? n + 1 : n);
      expect(s.inventory.some((r) => r.uid === 'u7777')).toBe(true);
    }
  });
});
