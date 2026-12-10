/**
 * ITEMS I-G9 — village food watch on the production board:
 *  - a village counts only when I have a job or a box at one of its workshops;
 *  - it shows when its food store is empty or lasts under FOOD_LOW_DAYS (villageFood.low), with the store, days,
 *    whether I stand there, the distance and one of my workshops there (for the route);
 *  - the one I stand in comes first; one row per village (the dock chip adds them: client boardAlert).
 * Read model only: nothing moves.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { ensureProd } from '../shared/production.ts';
import { productionBoard } from '../shared/production-board.ts';
import { FOOD_LOW_DAYS } from '../shared/village-feed.ts';
import type { GameState } from '../shared/types.ts';

function room(): RoomSim {
  const r = new RoomSim({ seed: 23 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === 'lakeside')!;
  r.place('dad', v.center.x, v.center.z);
  return r;
}
const box = (s: GameState, site: string, item: string, n: number) => (((ensureProd(s).box.dad ??= {})[site] ??= {})[item] = n);
const vil = (s: GameState, id: string) => s.villages.find((x) => x.id === id)!;

describe('I-G9 village food watch', () => {
  it('only villages I work in, only when low; near first; once per village', () => {
    const s = room().game.state;
    for (const v of s.villages) {
      v.stock.food = 0;
      v.foodDays = 0;
    }
    expect(productionBoard(s, 'dad').hungry).toEqual([]); // no part anywhere → nothing, however hungry
    box(s, 'kiln:ridge', 'charcoal', 3);
    box(s, 'mill:lakeside', 'flour', 2);
    box(s, 'bakery:lakeside', 'bread', 1);
    const h = productionBoard(s, 'dad').hungry;
    expect(h.map((x) => [x.v, x.near])).toEqual([
      ['lakeside', true],
      ['ridge', false],
    ]);
    expect(h[1]).toMatchObject({ site: 'kiln:ridge', food: 0, days: 0 });
    expect(h[1]!.dist).toBeGreaterThan(0);
  });

  it('a fed village drops off; an empty store counts whatever the days', () => {
    const s = room().game.state;
    box(s, 'kiln:ridge', 'charcoal', 3);
    const ridge = vil(s, 'ridge');
    ridge.stock.food = 30;
    ridge.foodDays = FOOD_LOW_DAYS + 2;
    expect(productionBoard(s, 'dad').hungry).toEqual([]);
    ridge.foodDays = FOOD_LOW_DAYS - 1;
    expect(productionBoard(s, 'dad').hungry.map((x) => x.v)).toEqual(['ridge']);
    ridge.foodDays = 9;
    ridge.stock.food = 0; // an empty store slows the crews whatever the farms promise
    expect(productionBoard(s, 'dad').hungry.map((x) => x.days)).toEqual([9]);
  });
});
