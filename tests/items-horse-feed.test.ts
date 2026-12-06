/**
 * ITEMS IQ1b: plausible horse fodder (plants only, each with its own nourishment, meat/hide/wood refused and never
 * taken) and one weight model for the player's bag and the saddlebag (with a safe re-weigh of old saddlebags).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RECIPES } from '../shared/data.ts';
import { plainTotal } from '../shared/inventory.ts';
import { inventoryWeight, unitWeight } from '../shared/weight.ts';
import { AA_HORSE, ensureHorseAa } from '../shared/horse-aa.ts';
import { HORSE_FODDER, isFodder, saddlebagKg } from '../shared/horse-feed.ts';

type G = ReturnType<typeof createGame>;
function withHorse(seed = 7): { g: G; h: G['state']['horses'][number] } {
  const g = createGame({ seed } as never) as G;
  const h = g.state.horses.find((x) => x.tamed) ?? g.state.horses[0]!;
  h.tamed = true;
  ensureHorseAa(h);
  g.drainEvents();
  return { g, h };
}
const toasts = (g: G) => (g.drainEvents() as { type: string; key?: string }[]).filter((e) => e.type === 'toast').map((e) => e.key);

describe('IQ1b horse fodder', () => {
  it('plants only: hay, feed, vegetables, fiber; never meat, hide or wood', () => {
    for (const id of ['hay', 'feed', 'vegetables', 'fiber']) expect(isFodder(id)).toBe(true);
    for (const id of ['meat', 'hide', 'wood', 'jerky', 'bread']) expect(isFodder(id)).toBe(false);
    // the craftable feed is a fiber + vegetable mash now, not made from meat
    const feed = RECIPES.find((r) => r.id === 'craft_feed')!;
    expect(feed.cost.meat ?? 0).toBe(0);
    expect(feed.cost.vegetables).toBeGreaterThan(0);
  });

  it('a meat request with hay in the bag feeds hay; meat is untouched', () => {
    const { g, h } = withHorse();
    g.state.inventory = [{ id: 'meat', qty: 3 }, { id: 'hay', qty: 2 }];
    h.hunger = 20;
    expect(g.command({ type: 'horseFeed', item: 'meat' } as never)).toBe(true);
    expect(plainTotal(g.state.inventory, 'meat')).toBe(3);
    expect(plainTotal(g.state.inventory, 'hay')).toBe(1);
    expect(h.hunger).toBe(20 + HORSE_FODDER.hay!.hunger);
    expect(toasts(g)).toContain('toast.horse_fed');
  });

  it('only meat, hide, wood in the bag: refused, nothing taken', () => {
    const { g, h } = withHorse();
    g.state.inventory = [{ id: 'meat', qty: 1 }, { id: 'hide', qty: 1 }, { id: 'wood', qty: 1 }];
    h.hunger = 10;
    expect(g.command({ type: 'horseFeed', item: 'meat' } as never)).toBe(false);
    expect(g.state.inventory.map((r) => r.qty)).toEqual([1, 1, 1]);
    expect(h.hunger).toBe(10);
    expect(toasts(g)).toContain('toast.horse_feed_bad');
  });

  it('each fodder has its own value (feed > hay > vegetables > fiber); a full horse refuses', () => {
    const gain = (id: string) => {
      const { g, h } = withHorse();
      g.state.inventory = [{ id: id as never, qty: 1 }];
      h.hunger = 0;
      g.command({ type: 'horseFeed', item: id } as never);
      return h.hunger!;
    };
    const v = ['feed', 'hay', 'vegetables', 'fiber'].map(gain);
    expect(v).toEqual([...v].sort((a, b) => b - a));
    expect(new Set(v).size).toBe(4);
    const { g, h } = withHorse();
    g.state.inventory = [{ id: 'hay', qty: 1 }];
    h.hunger = AA_HORSE.maxHunger;
    expect(g.command({ type: 'horseFeed', item: 'hay' } as never)).toBe(false);
    expect(plainTotal(g.state.inventory, 'hay')).toBe(1);
  });
});

describe('IQ1b one weight model for player and mount', () => {
  it('10 wood weighs the same in the saddlebag as in the player bag', () => {
    const { g, h } = withHorse();
    g.state.inventory = [{ id: 'wood', qty: 10 }, { id: 'fiber', qty: 20 }];
    const kg = inventoryWeight([{ id: 'wood', qty: 10 }]);
    expect(g.command({ type: 'horseBagPut', item: 'wood', qty: 10 } as never)).toBe(true);
    expect(h.bagWeight).toBeCloseTo(kg, 5);
    expect(h.bagWeight).toBeCloseTo(10 * unitWeight('wood'), 5);
    g.command({ type: 'horseBagPut', item: 'fiber', qty: 20 } as never);
    expect(h.bagWeight).toBeCloseTo(kg + 20 * unitWeight('fiber'), 5);
    expect(g.command({ type: 'horseBagTake', item: 'wood', qty: 4 } as never)).toBe(true);
    expect(plainTotal(g.state.inventory, 'wood')).toBe(4);
    expect(h.bagWeight).toBeCloseTo(6 * unitWeight('wood') + 20 * unitWeight('fiber'), 5);
  });

  it('the saddlebag limit is checked in the same kg; refused puts take nothing', () => {
    const { g, h } = withHorse();
    const n = Math.floor(AA_HORSE.bagWeightMax / unitWeight('stone')) + 1;
    g.state.inventory = [{ id: 'stone', qty: n }];
    expect(g.command({ type: 'horseBagPut', item: 'stone', qty: n } as never)).toBe(false);
    expect(plainTotal(g.state.inventory, 'stone')).toBe(n);
    expect(h.bag).toEqual([]);
    expect(toasts(g)).toContain('toast.horse_bag_heavy');
  });

  it('an old saddlebag is re-weighed once in the shared kg; nothing in it is removed, even over the limit', () => {
    const { g, h } = withHorse();
    h.bag = [{ id: 'stone', qty: 60 }, { id: 'meat', qty: 2 }]; // 61.6 kg, over the 40 kg limit
    h.bagWeight = 12; // what the old crude weights said
    g.tick(0.05);
    expect(h.bag).toEqual([{ id: 'stone', qty: 60 }, { id: 'meat', qty: 2 }]);
    expect(h.bagWeight).toBeCloseTo(saddlebagKg(h), 5);
    expect(h.bagWeight).toBeCloseTo(60 * unitWeight('stone') + 2 * unitWeight('meat'), 5);
  });
});

describe('IQ1b save', () => {
  it('a loaded save re-weighs the saddlebag and keeps every item', async () => {
    const { applySaveBlob, deserializeSave, serializeState } = await import('../shared/save.ts');
    const { g, h } = withHorse();
    h.bag = [{ id: 'wood', qty: 5 }];
    h.bagWeight = 6; // old crude 1.2 kg per wood
    const code = serializeState(g.state);
    const g2 = createGame({ seed: 7 } as never) as G;
    applySaveBlob(g2.state, deserializeSave(code)!);
    const h2 = g2.state.horses.find((x) => x.tamed && x.bag?.length)!;
    expect(h2.bag).toEqual([{ id: 'wood', qty: 5 }]);
    expect(h2.bagWeight).toBeCloseTo(5 * unitWeight('wood'), 5);
  });
});
