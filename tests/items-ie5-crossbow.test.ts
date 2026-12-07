/**
 * ITEMS I-E5 — the crossbow for COMBAT K8c (shared/combat/crossbow.ts): a graded, repairable tool like the bow, crafted
 * only in Hardcore at a workbench once a furnace stands (2 plank + 1 iron rod + 1 strap + 2 thread). Family and Classic
 * never see or craft it (nothing spent). The crafted crossbow is held (eq) and its grade reaches COMBAT's heldGradeMul.
 * Bolts wait for the ammo id (inbox-claude: `bolt` is the ⚡ HUD icon).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { ITEMS, RECIPES } from '../shared/data.ts';
import { recipeLocked, recipeShown } from '../shared/craft.ts';
import { unitWeight } from '../shared/weight.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { isDurable } from '../shared/repair.ts';
import { QUALITY_GEAR, GRADE_EFFECT } from '../shared/quality.ts';
import { heldGradeMul } from '../shared/combat/gear-grade.ts';
import type { GameState, PlacedBuild } from '../shared/types.ts';

const en = JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>;
const ru = JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>;
const R = RECIPES.find((r) => r.id === 'craft_crossbow')!;

type Mode = 'family' | 'classic' | 'hardcore';
function camp(mode: Mode) {
  const g = createGame({ seed: 12 });
  g.tick(0.1);
  const s = g.state;
  s.familyMode = mode === 'family';
  s.parental = { ...(s.parental ?? {}), hardcoreUnlocked: mode === 'hardcore' } as GameState['parental'];
  const p = s.player.position;
  s.builds.push({ uid: 'ie5_bench', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as PlacedBuild);
  s.builds.push({ uid: 'ie5_furnace', id: 'furnace', mat: 'stone', x: p.x - 1, y: p.y, z: p.z, rot: 0 } as PlacedBuild);
  for (const [id, n] of [['plank', 6], ['iron_rod', 3], ['strap', 3], ['thread', 6]] as const) addItem(s.inventory, id as never, n);
  g.tick(0.1); // furnace → furnace-gated recipes unlock (I6)
  return g;
}
const finish = (g: ReturnType<typeof camp>) => {
  for (let i = 0; i < 80; i++) g.tick(0.25);
};

describe('I-E5 crossbow', () => {
  it('item: graded tool, durable, weight, RU/EN name + description, Hardcore-only workbench recipe', () => {
    expect(ITEMS.crossbow).toMatchObject({ tool: true, stack: 1 });
    expect(QUALITY_GEAR.has('crossbow')).toBe(true);
    expect(isDurable('crossbow')).toBe(true);
    expect(unitWeight('crossbow')).toBeGreaterThan(unitWeight('bow'));
    for (const k of ['item.crossbow', 'craft.desc.crossbow']) {
      expect(en[k], k).toBeTruthy();
      expect(ru[k], k).toBeTruthy();
    }
    expect(R.meta).toMatchObject({ station: 'workbench', unlock: 'furnace', mode: 'hardcore' });
    expect(R.cost).toEqual({ plank: 2, iron_rod: 1, strap: 1, thread: 2 });
  });

  it('Family and Classic: hidden, locked, refused, nothing spent', () => {
    for (const mode of ['family', 'classic'] as Mode[]) {
      const g = camp(mode);
      const s = g.state;
      expect(recipeShown(s, R), mode).toBe(false);
      expect(recipeLocked(s, R), mode).toBe(true);
      expect(g.command({ type: 'craftQueue', recipeId: 'craft_crossbow', qty: 1 } as never), mode).toBe(false);
      g.command({ type: 'craft', recipeId: 'craft_crossbow' } as never);
      finish(g);
      expect(s.inventory.some((r) => r.id === 'crossbow'), mode).toBe(false);
      expect(itemQty(s.inventory, 'iron_rod' as never), mode).toBe(3);
    }
  });

  it('Hardcore: crafts a graded crossbow that is held, and its grade reaches COMBAT', () => {
    const g = camp('hardcore');
    const s = g.state;
    expect(recipeShown(s, R)).toBe(true);
    expect(recipeLocked(s, R)).toBe(false);
    g.command({ type: 'craftQueue', recipeId: 'craft_crossbow', qty: 1 } as never);
    finish(g);
    const row = s.inventory.find((r) => r.id === 'crossbow') as { uid?: string; g?: number; eq?: number; dur?: number } | undefined;
    expect(row?.uid).toBeTruthy();
    expect(row!.g).toBeGreaterThanOrEqual(0);
    expect(row!.eq).toBe(1);
    expect(itemQty(s.inventory, 'iron_rod' as never)).toBe(2);
    row!.g = 3;
    expect(heldGradeMul(s, 'crossbow')).toBeCloseTo(GRADE_EFFECT[3]!, 6);
  });
});
