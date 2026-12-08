import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { planChain, chainCraftable, startChain, chainTick } from '../shared/craft-chain.ts';
import type { GameEvent } from '../shared/types.ts';

// CRAFT-2 stage 1 (LEAD-2, owner 2026-12-07): show what can be made by re-crafting raw resources, and craft the whole chain with one tap.
function fresh() {
  const g = createGame({ seed: 7 });
  g.state.inventory.length = 0;
  g.state.craftQueue.length = 0;
  return g;
}

describe('craft chains', () => {
  it('plans fiber → rope and hide → leather before the sling, in order', () => {
    const g = fresh();
    addItem(g.state.inventory, 'fiber', 3); addItem(g.state.inventory, 'hide', 2);
    const p = planChain(g.state, 'craft_sling', 1);
    expect(p.missing).toEqual({});
    expect(p.steps.map((s) => s.recipeId)).toEqual(['craft_rope', 'craft_leather', 'craft_sling']);
    expect(p.stations).toEqual(['workbench']);
  });
  it('reports what raw material is missing and never spends anything', () => {
    const g = fresh();
    addItem(g.state.inventory, 'fiber', 3);
    const p = planChain(g.state, 'craft_sling', 1);
    expect(p.ok).toBe(false);
    expect(p.missing).toEqual({ hide: 2 });
    expect(plainTotal(g.state.inventory, 'fiber')).toBe(3);
  });
  it('uses what is in the bag first and makes only the shortfall (2 planks per log)', () => {
    const g = fresh();
    addItem(g.state.inventory, 'wood', 1); addItem(g.state.inventory, 'plank', 1);
    const p = planChain(g.state, 'craft_crate', 1);
    expect(p.ok).toBe(true);
    expect(p.steps).toEqual([{ recipeId: 'craft_plank', qty: 1 }, { recipeId: 'craft_crate', qty: 1 }]);
  });
  it('lists the chain-craftable recipes (not the directly craftable ones)', () => {
    const g = fresh();
    addItem(g.state.inventory, 'wood', 4);
    const ids = chainCraftable(g.state).map((x) => x.recipeId);
    expect(ids).toContain('craft_crate');
    expect(ids).not.toContain('craft_plank');
  });
  it('one command crafts the whole chain: later steps are queued when earlier ones deliver', () => {
    const g = fresh();
    addItem(g.state.inventory, 'wood', 1);
    const ev: GameEvent[] = [];
    expect(startChain(g.state, { recipeId: 'craft_crate', qty: 1 }, ev)).toBe(true);
    expect(g.state.craftQueue.map((j) => j.recipeId)).toEqual(['craft_plank']);
    for (let i = 0; i < 400 && (g.state.craftQueue.length || (g.state as { craftChain?: unknown[] }).craftChain?.length); i++) {
      g.tick(0.05);
      chainTick(g.state, ev);
    }
    expect((g.state as { craftChain?: unknown[] }).craftChain ?? []).toEqual([]);
    expect(plainTotal(g.state.inventory, 'wood')).toBe(0);
  });
});
