/** Weapons and horse gear now train a profession (they trained nothing before). */
import { describe, it, expect } from 'vitest';
import { craftProf } from '../shared/professions';
import { RECIPES } from '../shared/data';

const byId = (id: string) => RECIPES.find((r) => r.id === id)!;

describe('craftProf covers weapons and horse gear', () => {
  it('weapons are smith work', () => {
    for (const id of ['craft_sling', 'craft_bow', 'craft_arrow', 'craft_crossbow', 'craft_lasso']) expect(craftProf(byId(id)), id).toBe('smith');
  });
  it('horse gear follows its material', () => {
    expect(craftProf(byId('craft_hay'))).toBe('forager');
    expect(craftProf(byId('craft_feed'))).toBe('forager');
    expect(craftProf(byId('craft_horseshoe'))).toBe('smith');
    expect(craftProf(byId('craft_iron_stirrups'))).toBe('smith');
    expect(craftProf(byId('craft_saddle'))).toBe('tailor');
    expect(craftProf(byId('craft_leather_bridle'))).toBe('tailor');
  });
  it('only the trade pack still trains nothing', () => {
    const none = RECIPES.filter((r) => craftProf(r) === undefined).map((r) => r.id);
    expect(none).toEqual(['craft_trade_pack']);
  });
});
