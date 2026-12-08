/**
 * ITEMS I5: quality is authored per item in data/items.json (`quality: {enabled, maxGrade, durability}`) and rolled out
 * beyond the first slice (axe, pick, boots, bag) to the other durable craftables: hammer, sickle, clothes, saddle.
 * Validator over the whole catalog + odds properties for every enabled recipe + the old behaviour pinned.
 */
import { describe, expect, it } from 'vitest';
import { ITEMS, GEAR, RECIPES } from '../shared/data.ts';
import { QUALITY_GEAR, qualitySpec, craftDistribution, cumulative, type Grade } from '../shared/quality.ts';
import { DURABLE_TOOLS, baseDurability, craftMastery, isDurable, itemMax, migrateItems } from '../shared/repair.ts';
import { createGame } from '../shared/create-game.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { addItem } from '../shared/inventory.ts';

/** Owner rule: melee, bows, crossbows only — nothing that fires powder, darts or nets may ever get quality. */
const FORBIDDEN = /gun|rifle|pistol|musket|cannon|dart|powder/;
const FIRST_SLICE = ['axe', 'pick', 'trail_boots', 'ranger_bag'];
/** sickle: durable, but no recipe yet (found by the validator) — authored with enabled: false. */
const ROLLOUT = ['hammer', 'cloth_hat', 'hide_vest', 'hide_pants', 'leather_gloves', 'saddle'];
/** LEAD HORSE-2 stage 2 (owner 2026-12-07): craftable horse gear, graded and repairable like tack; base durability per piece. */
const HORSE2_GEAR: Record<string, number> = { wood_stirrups: 90, iron_stirrups: 140, rope_halter: 70, leather_bridle: 120, iron_shoes: 160, studded_shoes: 180, quilted_barding: 150, plume: 60 };
/** IQ2 I1 tier-2 gear: new items with their own authored durability (the old ones stay pinned below). */
const IQ2_GEAR: Record<string, number> = { waxed_boots: 140, canvas_coat: 120, field_hat: 110, work_gloves: 130, canvas_pack: 150 };
/** IQ3 stage 2: horse tack became graded, repairable instances (a deliberate addition to the durable set). */
const IQ3_TACK: Record<string, number> = { pack_saddle: 160, horse_blanket: 120 };
/** I-D3b: the bow became a graded, repairable instance (COMBAT heldGradeMul already reads its grade). Sling stays plain. */
const ID3_RANGED: Record<string, number> = { bow: 100, crossbow: 120, sling: 100 }; // I-E5: the crossbow (COMBAT K8c) is graded like the bow; COMBAT K9: the sling too

describe('I5 quality catalog (data-driven)', () => {
  it('validator: every quality entry is sane, craftable, durable, single-stack and never a firearm', () => {
    const defs = ITEMS as unknown as Record<string, { stack?: number; quality?: unknown }>;
    for (const [id, def] of Object.entries(defs)) {
      if (def.quality === undefined) continue;
      const q = qualitySpec(id)!;
      expect(q, id).toBeDefined();
      expect(Number.isInteger(q.maxGrade) && q.maxGrade >= 0 && q.maxGrade <= 4, id).toBe(true);
      expect(q.durability > 0, id).toBe(true);
      if (!q.enabled) continue;
      expect(FORBIDDEN.test(id), `${id} must never get quality`).toBe(false);
      expect(def.stack, `${id} stack`).toBe(1);
      expect(isDurable(id), `${id} durable`).toBe(true);
      expect(RECIPES.some((r) => r.output === id), `${id} has a recipe`).toBe(true);
    }
    expect([...QUALITY_GEAR].sort()).toEqual([...FIRST_SLICE, ...ROLLOUT, ...Object.keys(IQ2_GEAR), ...Object.keys(IQ3_TACK), ...Object.keys(ID3_RANGED), ...Object.keys(HORSE2_GEAR)].sort());
  });

  it('the durable set did not grow by accident: quality only on items that were already durable', () => {
    for (const id of QUALITY_GEAR) expect(DURABLE_TOOLS.has(id) || id in GEAR || id === 'saddle' || id in IQ3_TACK || id in ID3_RANGED || id in HORSE2_GEAR, id).toBe(true);
  });

  it('old behaviour pinned: base durability and the tier cap of every recipe are unchanged', () => {
    const old = (id: string) => (id === 'saddle' ? 150 : 100);
    for (const id of Object.keys(ITEMS)) if (isDurable(id)) expect(baseDurability(id), id).toBe(IQ2_GEAR[id] ?? IQ3_TACK[id] ?? ID3_RANGED[id] ?? HORSE2_GEAR[id] ?? old(id));
    const g = createGame({ seed: 3 });
    for (const r of RECIPES) {
      const tier = craftMastery(g.state, r).tier;
      expect(craftMastery(g.state, r).cap, r.id).toBe(Math.min(4, Math.max(1, tier) + 1));
    }
  });

  it('odds for every enabled recipe: sum to 100, never negative, monotone in mastery, exact 75 % Legendary at full mastery', () => {
    const g = createGame({ seed: 3 });
    for (const r of RECIPES.filter((x) => QUALITY_GEAR.has(x.output))) {
      const cap = craftMastery(g.state, r).cap as Grade;
      let prevTop = -1;
      let prevStd = 101;
      for (let k = 0; k <= 100; k++) {
        const d = craftDistribution(k / 100, cap);
        const sum = d.reduce((a, x) => a + x, 0);
        expect(Math.abs(sum - 100) < 1e-9, `${r.id} s=${k}`).toBe(true);
        expect(d.every((x) => x >= 0), r.id).toBe(true);
        for (let gr = cap + 1; gr <= 4; gr++) expect(d[gr], `${r.id} above cap`).toBe(0);
        const top = cumulative(d)[cap]!;
        expect(top + 1e-9 >= prevTop, `${r.id} top grade share monotone`).toBe(true);
        expect(d[0] - 1e-9 <= prevStd, `${r.id} standard share monotone`).toBe(true);
        prevTop = top;
        prevStd = d[0];
      }
      if (cap === 4) expect(craftDistribution(1, 4)[4]).toBe(75);
    }
  });

  it('a rolled-out item (hide vest) is crafted as a unique graded row with grade-scaled durability', () => {
    const g = createGame({ seed: 11 });
    const s = g.state;
    addItem(s.inventory, 'hide' as never, 60);
    addItem(s.inventory, 'fiber' as never, 60);
    for (let i = 0; i < 10; i++) g.command({ type: 'craft', recipeId: 'craft_hide_vest' } as never);
    const vests = s.inventory.filter((r) => r.id === 'hide_vest');
    expect(vests.length).toBeGreaterThan(0);
    for (const v of vests) {
      expect(v.uid).toBeDefined();
      expect(v.g).toBeDefined();
      expect(v.dur).toBe(itemMax('hide_vest', v.g as Grade));
    }
    expect(checkInvariants(s)).toEqual([]);
  });

  it('old saves: plain rows of newly graded items become Standard with full durability; nothing is lost (Family)', () => {
    const g = createGame({ seed: 4 });
    const s = g.state;
    s.familyMode = true;
    s.inventory = s.inventory.filter((r) => !ROLLOUT.includes(r.id));
    s.inventory.push({ id: 'hide_vest' as never, qty: 2 }, { id: 'hammer' as never, qty: 1 }, { id: 'saddle' as never, qty: 1 }, { id: 'sickle' as never, qty: 1 });
    migrateItems(s);
    for (const id of ['hide_vest', 'hammer', 'saddle']) {
      const rows = s.inventory.filter((r) => r.id === id);
      const units = rows.reduce((a, r) => a + (r.uid !== undefined ? 1 : r.qty), 0);
      expect(units, id).toBe(id === 'hide_vest' ? 2 : 1);
      for (const r of rows.filter((x) => x.uid !== undefined)) {
        expect(r.g ?? 0, id).toBe(0);
        expect(r.dur, id).toBe(itemMax(id, 0));
      }
    }
    expect(checkInvariants(s)).toEqual([]);
  });
});
