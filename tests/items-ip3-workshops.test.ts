/**
 * ITEMS IP3 — four more workshops on the E08 job engine (data/production.json):
 *  - mill (fiber → flour) and bakery (flour → bread) in meadow / lakeside, smelter (scrap + charcoal → ingot) in ridge /
 *    forest, brickworks (stone → brick) in ridge / meadow; nowhere else (refused, nothing moves);
 *  - every workshop turns its real inputs into its output exactly once, wages to the village, crew from its professions;
 *  - the smelter is the first two-input site: both inputs are reserved, a cancel returns both exactly; a missing second input
 *    refuses the start with nothing moved; the ledger is conserved.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { crews, ensureProd, jobView, SITE_KINDS, sitesOf, tickJobs, wageFor } from '../shared/production.ts';
import { RECIPES } from '../shared/data.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(v: string, items: Array<[string, number]> = [['fiber', 120], ['flour', 60], ['scrap', 60], ['charcoal', 30], ['stone', 60]]): RoomSim {
  const r = new RoomSim({ seed: 12 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const vil = s.villages.find((x) => x.id === v)!;
  r.place('dad', vil.center.x, vil.center.z);
  acc(s, 'dad').coins = 1000;
  for (const [id, n] of items) addItem(acc(s, 'dad').inventory, id as never, n);
  return r;
}
const work = (s: GameState, sec: number, step = 10) => {
  for (let t = 0; t < sec; t += step) {
    s.simTime += Math.min(step, sec - t);
    tickJobs(s, { events: [] });
  }
};
let n = 0;
const start = (r: RoomSim, site: string, units: number) => r.command('dad', { type: 'jobStart', site, units, txId: `ip3-${n++}` } as never);
const q = (s: GameState, id: string) => itemQty(acc(s, 'dad').inventory, id as never);

describe('IP3 mill, bakery, smelter, brickworks', () => {
  it('catalog and placement', () => {
    for (const k of ['mill', 'bakery', 'smelter', 'brickworks']) {
      const spec = SITE_KINDS[k]!;
      expect(spec, k).toBeTruthy();
      expect(RECIPES.some((r) => r.id === spec.recipe), k).toBe(true);
    }
    const s = room('meadow').game.state;
    const sites = sitesOf(s);
    for (const id of ['mill:meadow', 'mill:lakeside', 'bakery:meadow', 'smelter:ridge', 'smelter:forest', 'brickworks:ridge', 'brickworks:meadow']) expect(sites).toContain(id);
    for (const id of ['mill:ridge', 'bakery:forest', 'smelter:meadow', 'brickworks:lakeside']) expect(sites).not.toContain(id);
    const r = room('forest');
    const f0 = q(r.game.state, 'fiber');
    expect(start(r, 'mill:forest', 2).ok).toBe(false);
    expect(q(r.game.state, 'fiber')).toBe(f0);
  });

  for (const [site, v] of [
    ['mill:meadow', 'meadow'],
    ['bakery:lakeside', 'lakeside'],
    ['smelter:ridge', 'ridge'],
    ['brickworks:ridge', 'ridge'],
  ] as const) {
    it(`${site}: real inputs → output exactly once, wage to the village, crew from its professions`, () => {
      const r = room(v);
      const s = r.game.state;
      const spec = SITE_KINDS[site.split(':')[0]!]!;
      const rec = RECIPES.find((x) => x.id === spec.recipe)!;
      const vil = s.villages.find((x) => x.id === v)!;
      const l0 = ledger(s);
      const have0 = Object.fromEntries(Object.keys(rec.cost).map((k) => [k, q(s, k)]));
      const units = 6;
      expect(start(r, site, units)).toMatchObject({ ok: true });
      for (const [k, per] of Object.entries(rec.cost)) expect(q(s, k)).toBe(have0[k]! - (per ?? 0) * units);
      const crew = crews(s, [site]).get(site) ?? [];
      expect(crew.length).toBeGreaterThan(0);
      for (const m of crew) expect(spec.crew).toContain(m.profession);
      const t0 = vil.stock.coins;
      work(s, 600);
      expect(ensureProd(s).jobs.length).toBe(0);
      expect(jobView(s, 'dad', site).box).toEqual({ [rec.output]: rec.qty * units });
      expect(vil.stock.coins - t0).toBe(wageFor(spec, units));
      const out0 = q(s, rec.output);
      r.command('dad', { type: 'jobClaim', site, txId: `ip3c-${n++}` } as never);
      expect(q(s, rec.output) - out0).toBe(rec.qty * units);
      // conservation: inputs consumed, output created, coins only moved (player → village)
      const allow = [...Object.keys(rec.cost), rec.output];
      expect(ledgerDiff(l0, ledger(s), { allow })).toEqual([]);
      expect(checkInvariants(s)).toEqual([]);
    });
  }

  it('smelter: two inputs reserved together, cancel returns both; missing charcoal refuses with nothing moved', () => {
    const r = room('ridge');
    const s = r.game.state;
    const sc0 = q(s, 'scrap');
    const ch0 = q(s, 'charcoal');
    const c0 = acc(s, 'dad').coins;
    expect(start(r, 'smelter:ridge', 10).ok).toBe(true);
    expect(q(s, 'scrap')).toBe(sc0 - 20);
    expect(q(s, 'charcoal')).toBe(ch0 - 10);
    r.command('dad', { type: 'jobCancel', id: ensureProd(s).jobs[0]!.id, txId: 'ip3x' } as never);
    expect(q(s, 'scrap')).toBe(sc0);
    expect(q(s, 'charcoal')).toBe(ch0);
    expect(acc(s, 'dad').coins).toBe(c0);
    const r2 = room('ridge', [['scrap', 40]]);
    const s2 = r2.game.state;
    const l0 = ledger(s2);
    const sc = q(s2, 'scrap');
    expect(q(s2, 'charcoal')).toBe(0);
    expect(start(r2, 'smelter:ridge', 5).ok).toBe(false);
    expect(ledgerDiff(l0, ledger(s2))).toEqual([]);
    expect(q(s2, 'scrap')).toBe(sc);
  });
});
