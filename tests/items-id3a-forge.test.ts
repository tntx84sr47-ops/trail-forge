/**
 * ITEMS I-D3a — multi-recipe workshops (the forge: iron rods by default, iron sheet, rivets):
 *  - siteRecipes lists the default first; the quote and the job follow the chosen recipe (inputs, output, ETA);
 *  - a recipe the workshop does not have is refused (bad), nothing moves; a client quote for another output is 'stale';
 *  - each recipe converts exactly once, ledger conserved apart from its inputs/output; jobs of two recipes run side by side;
 *  - a job keeps its recipe through save → load; old commands without `recipe` still run the default.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { ensureProd, jobQuote, jobView, SITE_KINDS, siteRecipes, tickJobs } from '../shared/production.ts';
import type { GameState } from '../shared/types.ts';

function room(save?: string): RoomSim {
  const r = new RoomSim({ seed: 12, ...(save ? { save } : {}) });
  r.join('dad', { profile: 'adult', char: 'hero' });
  if (save) return r;
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === 'ridge')!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 1000;
  addItem(s.inventory, 'ingot' as never, 40);
  return r;
}
const work = (s: GameState, sec: number) => {
  for (let t = 0; t < sec; t += 10) {
    s.simTime += 10;
    tickJobs(s, { events: [] });
  }
};
const q = (s: GameState, id: string) => itemQty(s.inventory, id as never);
const start = (r: RoomSim, extra: Record<string, unknown>, tx: string) => r.command('dad', { type: 'jobStart', site: 'forge:ridge', units: 4, txId: tx, ...extra } as never);

describe('I-D3a multi-recipe forge', () => {
  it('recipes and quotes follow the choice', () => {
    expect(siteRecipes(SITE_KINDS.forge!)).toEqual(['craft_iron_rod', 'craft_iron_sheet', 'craft_rivet', 'craft_horseshoe']);
    expect(siteRecipes(SITE_KINDS.kiln!)).toEqual(['craft_charcoal']);
    const s = room().game.state;
    expect(jobQuote(s, 'forge:ridge', 4).out).toEqual({ item: 'iron_rod', n: 8 });
    expect(jobQuote(s, 'forge:ridge', 4, 'craft_iron_sheet')).toMatchObject({ inputs: { ingot: 8 }, out: { item: 'iron_sheet', n: 4 } });
    expect(jobQuote(s, 'forge:ridge', 4, 'craft_rivet').out).toEqual({ item: 'rivet', n: 32 });
    expect(jobQuote(s, 'forge:ridge', 4, 'craft_bread').reason).toBe('bad');
    expect(jobView(s, 'dad', 'forge:ridge').site!.recipes).toEqual(siteRecipes(SITE_KINDS.forge!));
  });

  it('a recipe the workshop lacks is refused; a stale output is refused; nothing moves', () => {
    const r = room();
    const s = r.game.state;
    const l0 = ledger(s);
    expect(start(r, { recipe: 'craft_bread' }, 'f-bad').ok).toBe(false);
    expect(start(r, { recipe: 42 }, 'f-bad2').ok).toBe(false);
    expect(start(r, { recipe: 'craft_iron_sheet', quote: { wage: 2, n: 4, item: 'rivet' } }, 'f-stale').ok).toBe(false);
    expect(ensureProd(s).jobs).toHaveLength(0);
    expect(ledgerDiff(l0, ledger(s))).toEqual([]);
  });

  it('two recipes side by side, each exactly once; ledger conserved; save → load keeps the recipe', () => {
    const r = room();
    const s = r.game.state;
    const l0 = ledger(s);
    const i0 = q(s, 'ingot');
    expect(start(r, { recipe: 'craft_iron_sheet' }, 'f1').ok).toBe(true);
    expect(start(r, {}, 'f2').ok).toBe(true); // old client: no recipe → default rods
    expect(q(s, 'ingot')).toBe(i0 - 8 - 4);
    expect(ensureProd(s).jobs.map((j) => j.recipe)).toEqual(['craft_iron_sheet', 'craft_iron_rod']);
    work(s, 10);
    const r2 = room(r.save());
    expect(ensureProd(r2.game.state).jobs.map((j) => j.recipe)).toEqual(['craft_iron_sheet', 'craft_iron_rod']);
    work(s, 600);
    work(r2.game.state, 600);
    for (const st of [s, r2.game.state]) expect(jobView(st, 'dad', 'forge:ridge').box).toEqual({ iron_sheet: 4, iron_rod: 8 });
    r.command('dad', { type: 'jobClaim', site: 'forge:ridge', txId: 'f-c' } as never);
    expect(q(s, 'iron_sheet')).toBeGreaterThanOrEqual(4);
    expect(ledgerDiff(l0, ledger(s), { allow: ['ingot', 'iron_sheet', 'iron_rod'] })).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });
});
