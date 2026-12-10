/**
 * ITEMS I-E9 — crossbow bolts for COMBAT K8c (shared/combat/crossbow.ts BOLT = 'crossbow_bolt'; LEAD: `bolt` is the ⚡ HUD
 * icon): a stackable ammo item, 6 bolts from 1 wood + 1 rivet + 1 fiber at a workbench once a furnace stands, Hardcore only.
 * Family and Classic never see or craft them (nothing spent). With the item in the catalog the crossbow spends one per shot
 * (tests/k8c-crossbow.test.ts covers the shot).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { ITEMS, RECIPES } from '../shared/data.ts';
import { recipeLocked, recipeShown } from '../shared/craft.ts';
import { unitWeight } from '../shared/weight.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { BOLT, boltsOf } from '../shared/combat/crossbow.ts';
import type { GameState, PlacedBuild } from '../shared/types.ts';

const en = JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>;
const ru = JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>;
const R = RECIPES.find((r) => r.id === 'craft_crossbow_bolt')!;

type Mode = 'family' | 'classic' | 'hardcore';
function camp(mode: Mode) {
  const g = createGame({ seed: 14 });
  g.tick(0.1);
  const s = g.state;
  s.familyMode = mode === 'family';
  s.parental = { ...(s.parental ?? {}), hardcoreUnlocked: mode === 'hardcore' } as GameState['parental'];
  const p = s.player.position;
  s.builds.push({ uid: 'ie9_bench', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as PlacedBuild);
  s.builds.push({ uid: 'ie9_furnace', id: 'furnace', mat: 'stone', x: p.x - 1, y: p.y, z: p.z, rot: 0 } as PlacedBuild);
  s.inventory = s.inventory.filter((r) => !['wood', 'rivet', 'fiber', BOLT].includes(r.id));
  for (const [id, n] of [['wood', 3], ['rivet', 3], ['fiber', 3]] as const) addItem(s.inventory, id as never, n);
  g.tick(0.1);
  return g;
}
const finish = (g: ReturnType<typeof camp>) => {
  for (let i = 0; i < 40; i++) g.tick(0.25);
};

describe('I-E9 crossbow bolts', () => {
  it('item: the id COMBAT shoots, stackable ammo, light, RU/EN, Hardcore-only workbench recipe', () => {
    expect(BOLT).toBe('crossbow_bolt');
    expect(ITEMS[BOLT as keyof typeof ITEMS]).toMatchObject({ stack: 30, loadout: 'ammo' });
    expect(unitWeight(BOLT)).toBeGreaterThan(unitWeight('arrow'));
    expect(unitWeight(BOLT)).toBeLessThan(0.2);
    for (const k of ['item.crossbow_bolt', 'craft.desc.crossbow_bolt']) {
      expect(en[k], k).toBeTruthy();
      expect(ru[k], k).toBeTruthy();
    }
    expect(R).toMatchObject({ output: BOLT, qty: 6, cost: { wood: 1, rivet: 1, fiber: 1 } });
    expect(R.meta).toMatchObject({ station: 'workbench', unlock: 'furnace', mode: 'hardcore', cat: 'weapons' }); // next to the crossbow and arrows
  });

  it('Family and Classic: hidden, locked, refused, nothing spent', () => {
    for (const mode of ['family', 'classic'] as Mode[]) {
      const g = camp(mode);
      const s = g.state;
      expect(recipeShown(s, R), mode).toBe(false);
      expect(recipeLocked(s, R), mode).toBe(true);
      expect(g.command({ type: 'craftQueue', recipeId: R.id, qty: 1 } as never), mode).toBe(false);
      g.command({ type: 'craft', recipeId: R.id } as never);
      finish(g);
      expect(itemQty(s.inventory, BOLT as never), mode).toBe(0);
      expect(itemQty(s.inventory, 'rivet' as never), mode).toBe(3);
    }
  });

  it('Hardcore: one craft makes 6 bolts in one stack; the crossbow counts them', () => {
    const g = camp('hardcore');
    const s = g.state;
    expect(recipeShown(s, R)).toBe(true);
    expect(recipeLocked(s, R)).toBe(false);
    g.command({ type: 'craftQueue', recipeId: R.id, qty: 2 } as never);
    finish(g);
    expect(itemQty(s.inventory, BOLT as never)).toBe(12);
    expect(s.inventory.filter((r) => r.id === BOLT)).toHaveLength(1);
    expect(itemQty(s.inventory, 'rivet' as never)).toBe(1);
    expect(boltsOf(s)).toBe(12);
  });
});
