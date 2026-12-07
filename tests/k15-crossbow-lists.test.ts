// COMBAT K15 — the non-violent rule in every list that shows weapons: a gentle world (Family / Classic) never offers a
// crossbow — not in the loadout candidates, not via setHotbarItem, not in the crafting list — and the crossbow item
// itself stays in the bag (never deleted). Hardcore offers it everywhere.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { offeredHere } from '../shared/combat/crossbow.ts';
import { candidates } from '../shared/loadout.ts';
import { recipeShown } from '../shared/craft.ts';
import { RECIPES } from '../shared/data.ts';
import type { GameState } from '../shared/types.ts';

function world(mode: 'family' | 'classic' | 'hardcore') {
  const g = createGame({ seed: 21 });
  if (mode !== 'family') g.command({ type: 'setFamily', on: false });
  else g.state.familyMode = true;
  if (mode === 'hardcore') {
    g.state.parental.hardcoreUnlocked = true;
    (g.state as GameState & { hardcore?: boolean }).hardcore = true;
  }
  g.state.inventory.push({ id: 'crossbow', qty: 1, uid: 'u4242', g: 1, dur: 120 } as never);
  g.drainEvents();
  return g;
}
const xbRecipes = RECIPES.filter((r) => r.output === 'crossbow');

describe('K15 crossbow never offered in a gentle world', () => {
  for (const mode of ['family', 'classic'] as const) {
    it(`${mode}: no crossbow in loadout candidates, set-hotbar refused, no crossbow recipe shown; the item stays`, () => {
      const g = world(mode);
      expect(offeredHere(g.state, 'crossbow')).toBe(false);
      expect(offeredHere(g.state, 'bow')).toBe(true); // blunt arrows: the bow stays in every mode
      expect(candidates(g.state, 'ranged').some((c) => c.id === 'crossbow')).toBe(false);
      const before = [...g.state.hotbar];
      g.command({ type: 'setHotbarItem', slot: 4, itemId: 'crossbow' as never });
      expect(g.state.hotbar).toEqual(before);
      expect(g.drainEvents().some((e) => e.type === 'toast' && e.key === 'toast.family_safe')).toBe(true);
      expect(xbRecipes.length).toBeGreaterThan(0);
      for (const r of xbRecipes) expect(recipeShown(g.state, r)).toBe(false);
      expect(g.state.inventory.some((r) => r.uid === 'u4242')).toBe(true);
    });
  }

  it('hardcore: the crossbow is offered in the loadout, the hotbar and the crafting list', () => {
    const g = world('hardcore');
    expect(offeredHere(g.state, 'crossbow')).toBe(true);
    expect(candidates(g.state, 'ranged').some((c) => c.id === 'crossbow')).toBe(true);
    g.command({ type: 'setHotbarItem', slot: 4, itemId: 'crossbow' as never });
    expect(g.state.hotbar[4]).toBe('crossbow');
    for (const r of xbRecipes) expect(recipeShown(g.state, r)).toBe(true);
  });
});
