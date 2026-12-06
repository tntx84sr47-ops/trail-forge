/**
 * ITEMS I-B2e — the HUD shows 2 toasts at a time, so a graded craft / harvest must not also emit the generic duplicate that
 * pushed the grade out of view: a quality craft emits "Crafted: X — grade N" and not "Made: X"; a farm harvest emits one
 * toast with the vegetable grade AND the fiber count. Plain crafts keep their "Made: X".
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { FARM_CFG } from '../shared/data.ts';
import { preferItemsToast } from '../shared/items-toasts.ts';
import { addItem } from '../shared/inventory.ts';
import type { GameEvent } from '../shared/types.ts';

type T = { type: 'toast'; key: string; args?: Record<string, string | number> };
const toasts = (evs: GameEvent[]) => evs.filter((e) => e.type === 'toast') as T[];

describe('I-B2e one toast per graded result', () => {
  it('quality craft: grade toast kept, generic "Made" dropped; plain craft keeps "Made"', () => {
    const g = createGame({ seed: 3 });
    const s = g.state;
    for (const id of ['hide', 'fiber', 'wood']) addItem(s.inventory, id as never, 30);
    g.drainEvents();
    g.command({ type: 'craft', recipeId: 'craft_hide_vest' } as never);
    g.tick(0.05);
    const k1 = toasts(g.drainEvents() as GameEvent[]).map((t) => t.key);
    expect(k1).toContain('toast.crafted_grade');
    expect(k1).not.toContain('toast.crafted');
    g.command({ type: 'craft', recipeId: 'craft_plank' } as never);
    g.tick(0.05);
    const k2 = toasts(g.drainEvents() as GameEvent[]).map((t) => t.key);
    expect(k2).toContain('toast.crafted');
    expect(k2).not.toContain('toast.crafted_grade');
  });

  it('harvest: one toast with the vegetable grade and the fiber count', () => {
    const evs: GameEvent[] = [
      { type: 'toast', key: 'toast.crop_good', args: { qty: 2 } },
      { type: 'toast', key: 'toast.farm_harvest', args: { qty: FARM_CFG.yieldQty } },
    ] as GameEvent[];
    preferItemsToast(evs, 0);
    const t = toasts(evs);
    expect(t.map((x) => x.key)).toEqual(['toast.crop_good']);
    expect(t[0]!.args).toEqual({ qty: 2, fiber: FARM_CFG.yieldQty });
  });

  it('nothing to fold: events are untouched', () => {
    const evs = [{ type: 'toast', key: 'toast.crafted', args: { item: 'plank', qty: 2 } }] as GameEvent[];
    preferItemsToast(evs, 0);
    expect(evs.length).toBe(1);
  });
});
