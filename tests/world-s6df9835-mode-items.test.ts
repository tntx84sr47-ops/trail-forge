import { describe, it, expect } from 'vitest';
import { HARDCORE_ONLY_ITEMS, recipeInMode, shownInMode } from '../shared/mode-items';
import { offeredHere } from '../shared/combat/crossbow';
import { recipeShown } from '../shared/craft';
import { ITEMS, RECIPES } from '../shared/data';

/* S-6df9835: one "shown in this mode" rule for hotbar, loadout, item card and craft lists. */
const family = { familyMode: true, parental: { hardcoreUnlocked: true } } as never;
const classic = { familyMode: false, parental: { hardcoreUnlocked: false } } as never;
const hardcore = { familyMode: false, parental: { hardcoreUnlocked: true } } as never;
const room = { familyMode: false, combat: { hc: 1 } } as never;

describe('S-6df9835 shownInMode', () => {
  it('Hardcore-only items come from data: broadhead arrows and the crossbow; family gear is not in it', () => {
    expect(HARDCORE_ONLY_ITEMS.has('crossbow')).toBe(true);
    expect(HARDCORE_ONLY_ITEMS.has('arrow')).toBe(true);
    for (const id of ['blunt_arrow', 'bow', 'hammer', 'axe', 'pickaxe']) expect(HARDCORE_ONLY_ITEMS.has(id), id).toBe(false);
    for (const r of RECIPES) if (r.meta?.mode === 'hardcore') expect(HARDCORE_ONLY_ITEMS.has(r.output), r.id).toBe(true);
  });
  it('Family and Classic never offer them; Hardcore (single player or room) does; an empty cell is fine', () => {
    for (const s of [family, classic]) {
      expect(shownInMode(s, 'crossbow')).toBe(false);
      expect(shownInMode(s, 'arrow')).toBe(false);
      expect(shownInMode(s, 'bow')).toBe(true);
      expect(shownInMode(s, null)).toBe(true);
    }
    for (const s of [hardcore, room]) for (const id of HARDCORE_ONLY_ITEMS) expect(shownInMode(s, id)).toBe(true);
  });
  it('COMBAT offeredHere (hotbar, loadout, to-hotbar) is the same rule for every item in every mode', () => {
    for (const s of [family, classic, hardcore, room]) for (const id of Object.keys(ITEMS)) expect(offeredHere(s, id), id).toBe(shownInMode(s, id));
  });
  it('ITEMS recipeShown (craft menu, chains, repair) is the same rule: no recipe offers a hidden item', () => {
    for (const s of [family, classic, hardcore, room])
      for (const r of RECIPES) {
        expect(recipeShown(s, r), r.id).toBe(recipeInMode(s, r));
        if (!shownInMode(s, r.output)) expect(recipeShown(s, r), r.id).toBe(false);
      }
  });
});
