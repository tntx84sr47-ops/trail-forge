/**
 * G139: craft grants character XP (owner: craft/work gave no XP feedback).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { addItem } from '../shared/inventory.ts';
import { craftProf } from '../shared/professions.ts';
import { RECIPES } from '../shared/data.ts';
import type { GameEvent } from '../shared/types.ts';

const rec = (id: string) => RECIPES.find((r) => r.id === id)!;

describe('G139 craft XP', () => {
  it('planks train smith + raise character XP with toast.xp_earn', () => {
    const g = createGame({ seed: 9 });
    const s = g.state;
    const p = s.player.position;
    s.builds.push({ uid: 'b_wb', id: 'workbench', mat: 'wood', x: p.x + 1, y: p.y, z: p.z, rot: 0 } as never);
    expect(craftProf(rec('craft_plank'))).toBe('smith');
    addItem(s.inventory, 'wood' as never, 8);
    const xp0 = s.vitals.xp;
    const lv0 = s.vitals.level;
    g.drainEvents();
    g.command({ type: 'craft', recipeId: 'craft_plank' } as never);
    for (let i = 0; i < 200; i++) g.tick(0.05);
    const ev = g.drainEvents() as GameEvent[];
    const xpToast = ev.filter((e) => e.type === 'toast' && (e as { key: string }).key === 'toast.xp_earn');
    expect(xpToast.length).toBeGreaterThanOrEqual(1);
    expect(s.vitals.level > lv0 || s.vitals.xp > xp0).toBe(true);
  });

  it('bread trains forager', () => {
    expect(craftProf(rec('craft_bread'))).toBe('forager');
  });
});
