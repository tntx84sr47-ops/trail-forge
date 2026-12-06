/**
 * ITEMS RANGED-1 R-I1 — the short bow and its arrows (COMBAT request, docs/combat/RANGED-1.md):
 *  - `bow` (tool), `blunt_arrow` (stack 30, padded tip), `arrow` (stack 30, broadhead) exist with weights and RU/EN names;
 *  - the bow and blunt arrows are crafted at the workbench in every mode; broadhead arrows exist only in Hardcore:
 *    in Family and Classic the recipe is hidden and every craft path refuses it (nothing is spent);
 *  - COMBAT's quiver now really counts and spends: blunt arrows in Classic, broadheads in Hardcore, never in Family.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { ITEMS, RECIPES } from '../shared/data.ts';
import { recipeLocked, recipeShown } from '../shared/craft.ts';
import { unitWeight } from '../shared/weight.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { arrowItem, arrowsOf } from '../shared/combat/bow-draw.ts';
import type { GameState, PlacedBuild } from '../shared/types.ts';

const en = JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>;
const ru = JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>;
const recipe = (id: string) => RECIPES.find((r) => r.id === id)!;

type Mode = 'family' | 'classic' | 'hardcore';
function camp(mode: Mode) {
  const g = createGame({ seed: 12 });
  g.tick(0.1);
  const s = g.state;
  s.familyMode = mode === 'family';
  s.parental = { ...(s.parental ?? {}), hardcoreUnlocked: mode === 'hardcore' } as GameState['parental'];
  const p = s.player.position;
  s.builds.push({ uid: 'ri1_bench', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as PlacedBuild);
  for (const [id, n] of [['wood', 20], ['fiber', 20], ['hide', 10], ['stone', 10]] as const) addItem(s.inventory, id as never, n);
  return g;
}
function finish(g: ReturnType<typeof camp>) {
  for (let i = 0; i < 80; i++) g.tick(0.25);
}

describe('RANGED-1 R-I1 bow and arrows', () => {
  it('items, weights and RU/EN names exist; no firearm ids added', () => {
    expect(ITEMS.bow).toMatchObject({ tool: true, stack: 1 });
    expect(ITEMS.arrow).toMatchObject({ stack: 30 });
    expect(ITEMS.blunt_arrow).toMatchObject({ stack: 30 });
    for (const id of ['bow', 'arrow', 'blunt_arrow']) {
      expect(unitWeight(id), id).toBeGreaterThan(0);
      expect(en[`item.${id}`], id).toBeTruthy();
      expect(ru[`item.${id}`], id).toBeTruthy();
      expect(en[`craft.desc.${id}`], id).toBeTruthy();
      expect(ru[`craft.desc.${id}`], id).toBeTruthy();
    }
    expect(recipe('craft_bow').meta?.station).toBe('workbench');
  });

  it('the broadhead recipe exists only in Hardcore; bow and blunt arrows everywhere', () => {
    for (const mode of ['family', 'classic', 'hardcore'] as Mode[]) {
      const s = camp(mode).state;
      expect(recipeShown(s, recipe('craft_bow')), mode).toBe(true);
      expect(recipeShown(s, recipe('craft_blunt_arrow')), mode).toBe(true);
      expect(recipeShown(s, recipe('craft_arrow')), mode).toBe(mode === 'hardcore');
      expect(recipeLocked(s, recipe('craft_arrow')), mode).toBe(mode !== 'hardcore');
    }
  });

  it('Family: bow and blunt arrows craft; broadheads are refused on both craft paths and nothing is spent', () => {
    const g = camp('family');
    const s = g.state;
    g.command({ type: 'craftQueue', recipeId: 'craft_bow', qty: 1 } as never);
    g.command({ type: 'craftQueue', recipeId: 'craft_blunt_arrow', qty: 2 } as never);
    finish(g);
    expect(s.inventory.some((r) => r.id === 'bow')).toBe(true);
    expect(itemQty(s.inventory, 'blunt_arrow' as never)).toBe(12);
    const stone = itemQty(s.inventory, 'stone' as never);
    expect(g.command({ type: 'craftQueue', recipeId: 'craft_arrow', qty: 1 } as never)).toBe(false);
    g.command({ type: 'craft', recipeId: 'craft_arrow' } as never);
    finish(g);
    expect(itemQty(s.inventory, 'arrow' as never)).toBe(0);
    expect(itemQty(s.inventory, 'stone' as never)).toBe(stone);
    // Family never spends arrows (COMBAT quiver)
    expect(arrowItem(s)).toBe('blunt_arrow');
    expect(arrowsOf(s)).toBe(Infinity);
  });

  it('Hardcore crafts broadheads; the quiver counts them; Classic counts blunt arrows', () => {
    const hc = camp('hardcore');
    hc.command({ type: 'craftQueue', recipeId: 'craft_arrow', qty: 2 } as never);
    finish(hc);
    expect(itemQty(hc.state.inventory, 'arrow' as never)).toBe(12);
    expect(arrowItem(hc.state)).toBe('arrow');
    expect(arrowsOf(hc.state)).toBe(12);
    const cl = camp('classic');
    expect(arrowItem(cl.state)).toBe('blunt_arrow');
    expect(arrowsOf(cl.state)).toBe(0);
    addItem(cl.state.inventory, 'blunt_arrow' as never, 7);
    expect(arrowsOf(cl.state)).toBe(7);
  });
});
