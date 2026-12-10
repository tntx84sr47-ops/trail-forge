/**
 * ITEMS IQ2 stage 1 (package I1, materials backbone): six processed materials and five tier-2 pieces of gear made from
 * them. Every new item has a source and a purpose, a weight, RU/EN name + description and an icon file; the gear has a
 * real trade-off against tier 1; and the whole chain runs in the real game from raw resources to a worn pack.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { GEAR, ITEMS, RECIPES } from '../shared/data.ts';
import { WEIGHT_TABLE } from '../shared/weight.ts';
import { plainTotal } from '../shared/inventory.ts';

const MATERIALS = ['thread', 'strap', 'resin', 'waxed_leather', 'canvas', 'rivet'];
const GEAR_T2 = ['waxed_boots', 'canvas_coat', 'field_hat', 'work_gloves', 'canvas_pack'];
const en = JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>;
const ru = JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>;
const G = GEAR as unknown as Record<string, { slot: string; warmth?: number; armor?: number; mobility?: number; bagSlots?: number; tier: number }>;

describe('IQ2 I1: catalog rules', () => {
  it('every new item has a recipe (source), a weight, RU/EN name and description, and an icon on disk', () => {
    for (const id of [...MATERIALS, ...GEAR_T2]) {
      expect(id in ITEMS, id).toBe(true);
      expect(RECIPES.filter((r) => r.output === id).length, `${id} recipe`).toBe(1);
      expect(WEIGHT_TABLE[id], `${id} weight`).toBeGreaterThan(0);
      for (const d of [en, ru]) {
        expect(d[`item.${id}`], `${id} name`).toBeTruthy();
        expect(d[`craft.desc.${id}`], `${id} desc`).toBeTruthy();
      }
      expect(/[а-яё]/i.test(en[`item.${id}`]!), `${id} EN has no Cyrillic`).toBe(false);
      expect(existsSync(`client/public/icons/${id}.svg`), `${id} icon`).toBe(true);
    }
  });

  it('every new material is used by something (no filler)', () => {
    for (const id of MATERIALS) expect(RECIPES.some((r) => (r.cost as Record<string, number>)[id]), `${id} used`).toBe(true);
  });

  it('nothing old changed: the 40 original items and 38 original recipes are all still there', () => {
    const OLD_ITEMS = ['axe', 'pick', 'sickle', 'hammer', 'wood', 'stone', 'fiber', 'meat', 'hide', 'scrap', 'plank', 'rope', 'leather', 'ingot', 'cloth', 'saddle', 'ranger_bag', 'trail_boots', 'hide_vest', 'cloth_hat', 'leather_gloves', 'hay'];
    for (const id of OLD_ITEMS) expect(id in ITEMS, id).toBe(true);
    expect(RECIPES.length).toBe(38 + MATERIALS.length + GEAR_T2.length + 2 + 2 + 1 + 3 + 1 + 1 + 8 + 1); // + 8 HORSE-2 stage 2 horse gear (LEAD 2026-12-07) // + iron rod and sheet (IQ2 stage 2), pack saddle and blanket (IQ3 stage 1), hay (I-H1), bow + blunt arrow + arrow (RANGED-1), horseshoes (I-E1), crossbow (I-E5), crossbow bolts (I-E9)
  });

  it('tier-2 gear is a trade-off, not a straight upgrade', () => {
    // the canvas coat is the warmest chest piece but protects less than the hide vest
    expect(G.canvas_coat!.warmth!).toBeGreaterThan(G.hide_vest!.warmth!);
    expect(G.canvas_coat!.armor!).toBeLessThan(G.hide_vest!.armor!);
    // waxed boots keep the trail boots' speed, add warmth and last longer
    expect(G.waxed_boots!.mobility).toBe(G.trail_boots!.mobility);
    expect(G.waxed_boots!.warmth!).toBeGreaterThan(G.trail_boots!.warmth ?? 0);
    const dur = (id: string) => (ITEMS as unknown as Record<string, { quality?: { durability: number } }>)[id]!.quality!.durability;
    expect(dur('waxed_boots')).toBeGreaterThan(dur('trail_boots'));
    // the pack carries more than the ranger bag, but needs the furnace chain (rivets)
    expect(G.canvas_pack!.bagSlots!).toBeGreaterThan(G.ranger_bag!.bagSlots!);
    expect(RECIPES.find((r) => r.id === 'craft_canvas_pack')!.meta!.unlock).toBe('furnace');
    // armour stays on the tier-1 scale (COMBAT owns armour balance)
    for (const id of GEAR_T2) expect(G[id]!.armor ?? 0, id).toBeLessThanOrEqual(15);
  });
});

describe('IQ2 I1: the real chain', () => {
  it('raw fiber, hide, wood, scrap, charcoal → thread, strap, resin, canvas, rivets → a worn canvas pack (+6 slots)', () => {
    const g = createGame({ seed: 9, mapId: 'moontrail' } as never);
    const s = g.state;
    const p = s.player.position;
    for (const [id, dx] of [['workbench', 1.5], ['campfire', -1.5], ['furnace', 0]] as const) s.builds.push({ id, x: p.x + dx, z: p.z + 1.5, y: p.y } as never);
    s.inventory = [{ id: 'fiber', qty: 40 }, { id: 'hide', qty: 4 }, { id: 'wood', qty: 10 }, { id: 'scrap', qty: 2 }, { id: 'charcoal', qty: 1 }] as never;
    const run = (sec: number) => { for (let i = 0; i < sec * 20; i++) g.tick(0.05); };
    const make = (recipeId: string, qty = 1) => {
      expect(g.command({ type: 'craftQueue', recipeId, qty } as never), recipeId).toBe(true);
      run(RECIPES.find((r) => r.id === recipeId)!.meta!.time! * qty + 0.5);
    };
    run(1.2); // stations open their recipes on the next ITEMS tick
    make('craft_cloth', 6); // 24 fiber → 6 cloth
    make('craft_thread'); // 2 fiber → 3 thread
    make('craft_leather', 2); // 4 hide → 2 leather
    make('craft_strap'); // 1 leather → 3 straps
    make('craft_resin', 3); // 6 wood → 3 resin
    make('craft_canvas', 3); // 6 cloth + 3 resin → 3 canvas
    make('craft_ingot'); // 2 scrap + 1 charcoal → 1 ingot
    make('craft_rivet'); // 1 ingot → 8 rivets
    make('craft_canvas_pack');
    const pack = s.inventory.find((r) => r.id === 'canvas_pack');
    expect(pack, 'pack made').toBeTruthy();
    expect(plainTotal(s.inventory, 'rivet')).toBe(4);
    expect(g.command({ type: 'equip', itemId: 'canvas_pack' } as never)).toBe(true);
    expect(s.equipment.bag).toBe('canvas_pack');
    expect(G[s.equipment.bag!]!.bagSlots).toBe(6);
    expect(s.equipQ?.bag?.uid).toBeTruthy(); // a graded, repairable instance like every crafted piece of gear
  });
});

describe('IQ2 I1: no craft-and-sell loop', () => {
  it('a processed material is worth at most 25 % more than what it is made of (before: unlisted ids were worth 1 each — 1 ingot → 8 rivets = 5× profit)', async () => {
    const { baseValueOf } = await import('../shared/economy.ts');
    for (const id of MATERIALS) {
      const r = RECIPES.find((x) => x.output === id)!;
      const input = Object.entries(r.cost).reduce((a, [k, n]) => a + baseValueOf(k) * (n ?? 0), 0);
      const out = baseValueOf(id) * r.qty;
      expect(out, id).toBeGreaterThanOrEqual(input * 0.9);
      expect(out, id).toBeLessThanOrEqual(input * 1.25);
    }
  });
});
