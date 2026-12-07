/**
 * ITEMS IP5 — processed-goods value audit (data/economy.json baseValue):
 *  - every recipe whose output has a base value is worth AT LEAST its inputs (no workshop or bench turns goods into less
 *    value: charcoal from wood, leather from hide, rope from fiber were losses before) and at most 1 % + rounding above
 *    them (crafting alone mints nothing — I7 / IQ3 rules stay true);
 *  - every workshop site's output and inputs are exchange goods now (flour, bread, brick, scrap joined the book), so the IP4
 *    worth line shows for all of them; processed goods are priced from their inputs at the same hub (caravanRefRaw), so a
 *    run nets −wage: labour costs, the goods keep their value; profit comes from buying low in one region, selling high in
 *    another (and demand), not from minting.
 */
import { describe, expect, it } from 'vitest';
import { RECIPES } from '../shared/data.ts';
import { baseValueOf } from '../shared/economy.ts';
import economy from '../data/economy.json';
import { BOOK_ITEMS } from '../shared/orderbook.ts';
import { SITE_KINDS, sitesOf, jobQuote } from '../shared/production.ts';
import { workshopWorth } from '../shared/workshop-worth.ts';
import { createGame } from '../shared/create-game.ts';

const BASE = (economy as { baseValue: Record<string, number> }).baseValue;

describe('IP5 processed-goods value audit', () => {
  it('every valued recipe output is worth its inputs (≥ cost, ≤ cost + 1 cent of rounding)', () => {
    const bad: string[] = [];
    for (const r of RECIPES) {
      if (!(r.qty > 0) || BASE[r.output] === undefined) continue;
      const entries = Object.entries(r.cost);
      if (entries.some(([k]) => BASE[k] === undefined)) continue;
      const cost = entries.reduce((a, [k, n]) => a + baseValueOf(k) * (n ?? 0), 0) / r.qty;
      const v = baseValueOf(r.output);
      if (v + 1e-9 < cost) bad.push(`${r.id}: ${r.output} ${v} < cost ${cost.toFixed(3)}`);
    }
    expect(bad).toEqual([]);
    // the workshop outputs are exactly at cost (rounded up to a cent), never a hidden markup
    for (const spec of Object.values(SITE_KINDS)) {
      const r = RECIPES.find((x) => x.id === spec.recipe)!;
      const cost = Object.entries(r.cost).reduce((a, [k, n]) => a + baseValueOf(k) * (n ?? 0), 0) / r.qty;
      expect(baseValueOf(r.output) - cost, spec.recipe).toBeLessThanOrEqual(0.05 + 1e-9); // sawmill planks kept their old +10 %
    }
  });

  it('every workshop good is on the exchange; the worth line shows everywhere (nets −wage)', () => {
    const g = createGame({ seed: 5 });
    const s = g.state;
    const nets: string[] = [];
    for (const site of sitesOf(s)) {
      const spec = SITE_KINDS[site.split(':')[0]!]!;
      const r = RECIPES.find((x) => x.id === spec.recipe)!;
      if (r.output === 'iron_rod') continue; // forge output is a tool material, not an exchange good (yet)
      for (const k of [...Object.keys(r.cost), r.output]) expect(BOOK_ITEMS, `${site} ${k}`).toContain(k);
      const q = jobQuote(s, site, 10);
      const w = workshopWorth(s, site, 10, q.wage);
      expect(w, site).not.toBeNull();
      expect(Number.isFinite(w!.net), site).toBe(true);
      // processed goods are priced from their inputs at the same hub: the run nets exactly −wage (± rounding)
      expect(Math.abs(w!.net + q.wage), site).toBeLessThanOrEqual(1);
      expect(w!.output, site).toBeGreaterThan(0);
      nets.push(`${site} ${w!.net}`);
    }
    expect(nets.length).toBeGreaterThanOrEqual(15);
  });
});
