/**
 * S-6df9835 (LEAD pick 07): ONE answer to "is this item part of this world's mode?", so a non-violent rule cannot be
 * missed in one list. Family and Classic are gentle (CLAUDE.md: calm / capture / defeat, killing only in Hardcore):
 * an item that only harms exists there only as a bag row — never offered in the hotbar, the loadout, the item card's
 * "to hotbar", or the craft lists. Nothing is deleted: switching to Hardcore shows it again.
 *
 * The Hardcore-only set comes from data, not from a hand-kept list:
 *  - every recipe output whose recipe is `meta.mode: 'hardcore'` (ITEMS RANGED-1: broadhead `arrow`, `crossbow`),
 *    unless a gentle recipe also makes it;
 *  - the crossbow (COMBAT K8c/K15: it only harms, even when found or traded rather than crafted).
 * Callers: COMBAT `offeredHere` (hotbar, set-hotbar, loadout candidates, "to hotbar") and ITEMS `recipeShown`
 * (craft menu, craft chains, repair) both delegate here.
 */
import { RECIPES, type Recipe } from './data.ts';
import { hardcoreRules, type RulesState } from './combat/rules.ts';

function hardcoreOnly(recipes: readonly Recipe[]): Set<string> {
  const hard = new Set<string>();
  const soft = new Set<string>();
  for (const r of recipes) (r.meta?.mode === 'hardcore' ? hard : soft).add(r.output);
  for (const id of soft) hard.delete(id);
  hard.add('crossbow');
  return hard;
}

/** Items that exist (are offered / craftable) only in Hardcore worlds. */
export const HARDCORE_ONLY_ITEMS: ReadonlySet<string> = hardcoreOnly(RECIPES);

/** Is this item offered in this world's lists? An empty cell (null / '') is always fine. */
export function shownInMode(state: RulesState, id: string | null | undefined): boolean {
  return !id || !HARDCORE_ONLY_ITEMS.has(id) || hardcoreRules(state);
}

/** Is this recipe part of this world? Its own `meta.mode` and its output both have to be allowed. */
export function recipeInMode(state: RulesState, r: Pick<Recipe, 'output' | 'meta'>): boolean {
  if (r.meta?.mode === 'hardcore' && !hardcoreRules(state)) return false;
  return shownInMode(state, r.output);
}
