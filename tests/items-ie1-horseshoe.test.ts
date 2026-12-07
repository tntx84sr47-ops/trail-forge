/**
 * ITEMS I-E1 — horseshoes: item + furnace recipe (1 ingot → 4) + forge workshop recipe. The id is exactly the one WORLD's
 * shoeing sink spends (`horseCare {op:'shoe'}` takes HCARE.shoes plain horseshoes), weight is conserved (1.2 kg ingot →
 * 4 × 0.3 kg) and the value follows cost parity (no craft-and-sell profit, no loss either).
 */
import { describe, expect, it } from 'vitest';
import { ITEMS, RECIPES } from '../shared/data.ts';
import { HCARE, HORSESHOE } from '../shared/world/horse-care.ts';
import { unitWeight } from '../shared/weight.ts';
import { itemPrice } from '../shared/economy.ts';
import { jobQuote, siteRecipes, SITE_KINDS } from '../shared/production.ts';
import { createGame } from '../shared/create-game.ts';

describe('I-E1 horseshoes', () => {
  it('the item WORLD spends exists, stacks, and one shoeing set is craftable from one ingot', () => {
    expect(HORSESHOE in ITEMS).toBe(true);
    expect((ITEMS as Record<string, { stack?: number }>)[HORSESHOE]!.stack).toBeGreaterThanOrEqual(HCARE.shoes);
    const r = RECIPES.find((x) => x.output === HORSESHOE)!;
    expect(r).toMatchObject({ id: 'craft_horseshoe', qty: 4, cost: { ingot: 1 } });
    expect(r.meta?.station).toBe('furnace');
    expect(r.qty).toBeGreaterThanOrEqual(HCARE.shoes);
  });

  it('weight is conserved and the value is cost parity with the ingot', () => {
    expect(unitWeight('horseshoe') * 4).toBeCloseTo(unitWeight('ingot'), 6);
    expect(itemPrice('horseshoe') * 4).toBeGreaterThanOrEqual(itemPrice('ingot') * 0.95);
    expect(itemPrice('horseshoe') * 4).toBeLessThanOrEqual(itemPrice('ingot') * 1.25);
  });

  it('the forge workshop offers it: 4 ingots → 16 horseshoes', () => {
    expect(siteRecipes(SITE_KINDS.forge!)).toContain('craft_horseshoe');
    const s = createGame({ seed: 2 }).state;
    expect(jobQuote(s, 'forge:ridge', 4, 'craft_horseshoe').out).toEqual({ item: 'horseshoe', n: 16 });
  });
});
