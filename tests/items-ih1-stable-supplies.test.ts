/**
 * ITEMS I-H1 — hay (the best horse fodder) can be made: 4 fresh fiber dry into 2 hay over 20 s, and that is worth it
 * (2 hay feed a horse more than the 4 fiber would). The stable supply contract for WORLD's stables takes exactly the
 * horse fodder (same nourishment as hand feeding) and water skins, never meat / hide / wood.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RECIPES } from '../shared/data.ts';
import { HORSE_FODDER } from '../shared/horse-feed.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { STABLE_SUPPLIES, supplyOf, supplyTotal } from '../shared/stable-supplies.ts';

describe('I-H1 stable supplies', () => {
  it('hay has a source: a start recipe from fiber, worth more as fodder than its fiber', () => {
    const r = RECIPES.find((x) => x.output === 'hay')!;
    expect(r).toBeTruthy();
    expect(r.meta?.unlock ?? 'start').toBe('start');
    expect(r.meta?.station ?? 'none').toBe('none');
    const fiberIn = (r.cost as Record<string, number>).fiber!;
    expect(r.qty * HORSE_FODDER.hay!.hunger).toBeGreaterThan(fiberIn * HORSE_FODDER.fiber!.hunger);
  });

  it('crafting hay in the real game: fiber in, hay out, invariants clean', () => {
    const g = createGame({ seed: 4 });
    const s = g.state;
    addItem(s.inventory, 'fiber' as never, 8);
    const f0 = plainTotal(s.inventory, 'fiber');
    const h0 = plainTotal(s.inventory, 'hay');
    g.command({ type: 'craft', recipeId: 'craft_hay' } as never);
    g.tick(0.05);
    expect(plainTotal(s.inventory, 'fiber')).toBe(f0 - 4);
    expect(plainTotal(s.inventory, 'hay')).toBe(h0 + 2);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('a stable takes the horse fodder (same nourishment as hand feeding) and water skins, never meat / hide / wood', () => {
    for (const [id, f] of Object.entries(HORSE_FODDER)) expect(supplyOf(id)).toEqual({ food: f.hunger, water: 0 });
    expect(supplyOf('water_skin')!.water).toBeGreaterThan(0);
    for (const id of ['meat', 'hide', 'wood', 'stone']) expect(supplyOf(id)).toBeNull();
    expect(Object.keys(STABLE_SUPPLIES).sort()).toEqual([...Object.keys(HORSE_FODDER), 'water_skin'].sort());
    expect(supplyTotal([{ id: 'hay', qty: 3 }, { id: 'water_skin', qty: 2 }, { id: 'meat', qty: 9 }])).toEqual({
      food: 3 * HORSE_FODDER.hay!.hunger,
      water: 2 * supplyOf('water_skin')!.water,
    });
  });
});
