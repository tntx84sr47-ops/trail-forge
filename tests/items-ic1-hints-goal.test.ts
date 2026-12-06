/**
 * ITEMS I-C1 (found on the 956x440 probe): with 3 cloth + 4 fiber in the bag the HUD thought line threw every frame —
 * craft_sleeping_bag carries `goalId: "bed"`, which has no GOAL_META entry, so `labelOf` read `.labelEn` of undefined and
 * the bag / repair windows rendered empty. hintsFor must survive every recipe being affordable, in both locales.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RECIPES } from '../shared/data.ts';
import { hintsFor } from '../shared/hints.ts';

describe('I-C1 hints with any recipe affordable', () => {
  it('no recipe goalId crashes the thought line (sleeping bag "bed" included)', () => {
    const g = createGame({ seed: 7 });
    const s = g.state;
    const need = new Map<string, number>();
    for (const r of RECIPES) for (const [id, n] of Object.entries(r.cost)) need.set(id, Math.max(need.get(id) ?? 0, n as number));
    s.inventory = [...need].map(([id, n]) => ({ id, qty: n * 2 })) as never;
    (s as { labor: { points: number } }).labor.points = 9999;
    for (const loc of ['ru', 'en'] as const) {
      const h = hintsFor(s, s.player.id, loc);
      for (const c of h.craftable) expect(typeof c.label, c.recipeId).toBe('string');
    }
  });
});
