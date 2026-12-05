import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { itemQty } from '../shared/inventory.ts';
import { RECIPES, ITEMS } from '../shared/data.ts';
import { recipeIcon, recipeOutputId, craftMaxQty, recipeCat, CRAFT_CATS } from '../shared/craft.ts';
import ru from '../client/src/i18n/ru.json';
import en from '../client/src/i18n/en.json';

type G = ReturnType<typeof createGame>;
const fresh = () => createGame({ seed: 9, mapId: 'moontrail' } as never) as G;
const run = (g: G, sec: number) => {
  for (let i = 0; i < sec * 20; i++) g.tick(0.05);
};

describe('craft icons and names (owner: wrong symbols in the craft window)', () => {
  it('placed objects show their own icon, never the wood/stone they are made from', () => {
    for (const r of RECIPES) {
      if (!r.meta?.place && !r.meta?.farm) continue;
      const icon = recipeIcon(r);
      expect(icon, r.id).not.toBe(ITEMS.wood.icon);
      expect(icon, r.id).not.toBe(ITEMS.stone.icon);
      expect(icon, r.id).not.toBe(ITEMS.seed_fiber.icon);
    }
  });

  it('every recipe result has its own icon (no two different results look the same)', () => {
    const seen = new Map<string, string>();
    for (const r of RECIPES) {
      const out = recipeOutputId(r);
      const icon = recipeIcon(r);
      const prev = seen.get(icon);
      if (prev) expect(prev, `${icon} used by ${prev} and ${out}`).toBe(out);
      seen.set(icon, out);
    }
    // materials that feed recipes must not share an icon with a different recipe result
    for (const r of RECIPES) {
      for (const id of Object.keys(r.cost)) {
        const owner = seen.get(ITEMS[id as keyof typeof ITEMS].icon);
        if (owner) expect(owner, `${id} looks like ${owner}`).toBe(id);
      }
    }
  });

  it('every recipe has a name, description and tab in RU and EN', () => {
    for (const r of RECIPES) {
      const out = recipeOutputId(r);
      for (const d of [ru, en] as Record<string, string>[]) {
        expect(d['item.' + out], out).toBeTruthy();
        expect(d['craft.desc.' + out], out).toBeTruthy();
      }
      expect(CRAFT_CATS).toContain(recipeCat(r));
    }
  });
});

describe('craft queue rules', () => {
  it('a recipe that needs a workbench cannot be queued away from one, and nothing is taken', () => {
    const g = fresh();
    const s = g.state as any;
    s.builds = s.builds.filter((b: any) => !String(b.id).startsWith('workbench'));
    s.inventory = [{ id: 'cloth', qty: 2 }];
    g.command({ type: 'craftQueue', recipeId: 'craft_bandage', qty: 1 } as never);
    expect(s.craftQueue.length).toBe(0);
    expect(itemQty(s.inventory, 'cloth')).toBe(2);
    const ev = g.drainEvents() as any[];
    expect(ev.some((e) => e.type === 'toast' && e.key === 'toast.craft_station')).toBe(true);
  });

  it('batch crafting: Max is limited by materials; ×3 planks gives 6 planks after 6 s', () => {
    const g = fresh();
    const s = g.state as any;
    s.inventory = [{ id: 'wood', qty: 3 }];
    const r = RECIPES.find((x) => x.id === 'craft_plank')!;
    expect(craftMaxQty(s, r)).toBe(3);
    g.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 3 } as never);
    expect(itemQty(s.inventory, 'wood')).toBe(0);
    run(g, 6.2);
    expect(itemQty(s.inventory, 'plank')).toBe(6);
    const ev = g.drainEvents() as any[];
    const done = ev.find((e) => e.type === 'toast' && e.key === 'toast.craft_done');
    expect(done.args).toEqual({ item: 'plank', qty: 6 });
    expect(ev.some((e) => e.type === 'craft' && e.item === 'plank' && e.qty === 6 && typeof e.x === 'number')).toBe(true);
  });

  it('a placed workbench from the queue appears in front of the player and opens workbench recipes', () => {
    const g = fresh();
    const s = g.state as any;
    s.builds = s.builds.filter((b: any) => !String(b.id).startsWith('workbench'));
    s.workbenchTier = 0;
    s.inventory = [
      { id: 'plank', qty: 4 },
      { id: 'scrap', qty: 2 },
    ];
    s.player.yaw = 0; // facing +z
    const p0 = { ...s.player.position };
    g.command({ type: 'craftQueue', recipeId: 'craft_workbench', qty: 5 } as never);
    expect(s.craftQueue[0].qty).toBe(1); // placeables are one at a time
    run(g, 4.2);
    // G148 (Rust-like placement): the finished craft opens the placement ghost, already paid; Place confirms
    expect(s.build.selected).toBe('workbench');
    expect(s.build.craftRefund).toBeTruthy();
    g.command({ type: 'buildPlace' } as never);
    const wb = s.builds.find((b: any) => b.id === 'workbench');
    expect(wb).toBeTruthy();
    expect(wb.z - p0.z).toBeGreaterThan(1);
    expect(s.workbenchTier).toBeGreaterThanOrEqual(1);
  });
});

describe('crafting animation', () => {
  it('standing still while the queue runs: hero plays "craft" and hammer strokes fire; walking stops the pose', () => {
    const g = fresh();
    const s = g.state as any;
    s.inventory = [{ id: 'fiber', qty: 8 }];
    g.command({ type: 'craftQueue', recipeId: 'craft_cloth', qty: 2 } as never);
    g.drainEvents();
    run(g, 2);
    expect(s.player.anim).toBe('craft');
    const hits = (g.drainEvents() as any[]).filter((e) => e.type === 'craftHit');
    expect(hits.length).toBeGreaterThanOrEqual(2);
    run(g, 5);
    expect(itemQty(s.inventory, 'cloth')).toBe(2);
    expect(s.player.anim).not.toBe('craft');
  });
});
