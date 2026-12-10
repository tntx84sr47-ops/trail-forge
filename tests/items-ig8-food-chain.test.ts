/**
 * ITEMS I-G8 — food-chain polish:
 *  - villageFood reads the village store and its days of food (the villages sim's foodDays);
 *  - «▶ Run the whole chain» on a food chain (mill → bakery) sets «keep the village fed» (CHAIN_FEED) on the last step only;
 *    a non-food chain (kiln → smelter → forge) gets no feed;
 *  - the server accepts the chain orders as sent, and running the world turns fiber into bread that feeds the village,
 *    every item and coin accounted (village food counts as meat in the ledger).
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ensureProd, tickJobs } from '../shared/production.ts';
import { productionBoard } from '../shared/production-board.ts';
import { chainRun } from '../shared/production-chains.ts';
import { CHAIN_FEED, villageFood } from '../shared/village-feed.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import type { GameState } from '../shared/types.ts';

function room(village: string): RoomSim {
  const r = new RoomSim({ seed: 21 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === village)!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 5000;
  for (const id of ['fiber', 'wood', 'scrap']) {
    s.inventory = s.inventory.filter((x) => x.id !== id);
    addItem(s.inventory, id as never, 60);
  }
  return r;
}
const work = (s: GameState, sec: number) => {
  for (let t = 0; t < sec; t += 5) {
    s.simTime += 5;
    tickJobs(s, { events: [] });
  }
};
const chainAt = (s: GameState, v: string) => productionBoard(s, 'dad').chains.find((c) => c.v === v)!;

describe('I-G8 food chain', () => {
  it('villageFood: store, cap and whole days', () => {
    const r = room('lakeside');
    const s = r.game.state;
    const v = s.villages.find((x) => x.id === 'lakeside')!;
    v.stock.food = 12.7;
    v.foodDays = 2.9;
    expect(villageFood(s, 'lakeside')).toEqual({ food: 12, cap: v.stockCap, days: 2, low: true });
    v.foodDays = 5;
    expect(villageFood(s, 'lakeside')!.low).toBe(false);
    v.stock.food = 0.5;
    expect(villageFood(s, 'lakeside')!.low).toBe(true); // the crews go hungry on an empty store whatever the farms promise
    expect(villageFood(s, 'nowhere')).toBeNull();
  });

  it('a food chain keeps the village fed on its last step only; other chains do not', () => {
    const lake = room('lakeside').game.state;
    const plan = chainRun(lake, chainAt(lake, 'lakeside'));
    expect(plan.ok).toBe(true);
    expect(plan.food).toBe(true);
    expect(plan.cmds.map((c) => [c.site, c.feed])).toEqual([
      ['mill:lakeside', undefined],
      ['bakery:lakeside', CHAIN_FEED],
    ]);
    const ridge = room('ridge').game.state;
    const iron = chainRun(ridge, chainAt(ridge, 'ridge'));
    expect(iron.food).toBe(false);
    expect(iron.cmds.every((c) => c.feed === undefined)).toBe(true);
  });

  it('run it: fiber → flour → bread into the village store, accounted', () => {
    const r = room('lakeside');
    const s = r.game.state;
    const v = s.villages.find((x) => x.id === 'lakeside')!;
    v.stock.food = 0;
    v.stock.coins = 2000;
    const L0 = ledger(s);
    const plan = chainRun(s, chainAt(s, 'lakeside'));
    plan.cmds.forEach((c, i) => expect(r.command('dad', { ...c, txId: `g8-${i}` } as never).ok).toBe(true));
    const bakery = ensureProd(s).jobs.find((j) => j.site === 'bakery:lakeside')!;
    expect(bakery).toMatchObject({ chain: true, feed: CHAIN_FEED });
    work(s, 1500);
    expect(v.stock.food).toBeGreaterThan(0); // bread reached the store with nothing carried
    expect(ledgerDiff(L0, ledger(s), { allow: ['meat', 'fiber', 'flour', 'bread'] })).toEqual([]);
  });
});
