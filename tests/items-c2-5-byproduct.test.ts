/** ITEMS C2-5 — by-products: planks leave sawdust, ingots leave slag; deterministic, never removes the output. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { byproductCount, BYPRODUCTS } from '../shared/byproduct.ts';
import { itemQty } from '../shared/inventory.ts';
import { addItem } from '../shared/inventory.ts';

describe('C2-5 by-products', () => {
  it('is deterministic and only for recipes that have one', () => {
    const st = { simTime: 123.45 };
    expect(byproductCount(st, 42, 'craft_plank', 20)).toBe(byproductCount(st, 42, 'craft_plank', 20));
    expect(byproductCount(st, 42, 'craft_rope', 20)).toBe(0);
    expect(byproductCount(st, 42, 'craft_plank', 0)).toBe(0);
  });
  it('averages near the chance over many batches and is capped per batch', () => {
    let hit = 0;
    for (let t = 0; t < 400; t++) hit += byproductCount({ simTime: t * 7.3 }, 9, 'craft_plank', 10);
    const rate = hit / 4000;
    expect(rate).toBeGreaterThan(BYPRODUCTS.craft_plank!.chance - 0.06);
    expect(rate).toBeLessThan(BYPRODUCTS.craft_plank!.chance + 0.06);
    expect(byproductCount({ simTime: 1 }, 1, 'craft_plank', 9999)).toBeLessThanOrEqual(50);
  });
  it('a finished plank batch keeps its planks and may add sawdust', () => {
    const g = createGame({ seed: 5 });
    addItem(g.state.inventory, 'wood', 40);
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 20 } as never);
    for (let i = 0; i < 20 * 120; i++) g.tick(0.05);
    expect(itemQty(g.state.inventory, 'plank')).toBe(40);
    expect(itemQty(g.state.inventory, 'sawdust')).toBeGreaterThan(0);
  });
});
