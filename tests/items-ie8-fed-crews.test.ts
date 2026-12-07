/**
 * ITEMS I-E8 — fed crews: workshop crews are villagers and eat from the village food stock (villages/sim.ts). A village
 * with no food works its workshops at ×HUNGRY_MUL (never stopped); food back in stock → full speed again. Workshops never
 * take food themselves (no double count); the sheet's read model says whether the crew is fed.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ensureProd, jobView, tickJobs } from '../shared/production.ts';
import { HUNGRY_MUL, crewFed, fedMul } from '../shared/site-upkeep.ts';
import type { GameState } from '../shared/types.ts';

function room(): RoomSim {
  const r = new RoomSim({ seed: 4 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 5000;
  addItem(s.inventory, 'wood' as never, 500);
  return r;
}
const site = (s: GameState) => `sawmill:${s.villages[0]!.id}`;
const work = (s: GameState, sec: number, step = 10) => {
  for (let t = 0; t < sec; t += step) {
    s.simTime += Math.min(step, sec - t);
    tickJobs(s, { events: [] });
  }
};
const boxed = (s: GameState) => ensureProd(s).box.dad?.[site(s)]?.plank ?? 0;

describe('I-E8 fed crews', () => {
  it('helpers: ≥ 1 food in stock = fed (×1); less = ×HUNGRY_MUL; unknown village = fed', () => {
    expect(crewFed({ stock: { food: 3 } })).toBe(true);
    expect(fedMul({ stock: { food: 1 } })).toBe(1);
    expect(fedMul({ stock: { food: 0.5 } })).toBe(HUNGRY_MUL); // a trickle from the fields is not a meal
    expect(crewFed({ stock: { food: 0 } })).toBe(false);
    expect(fedMul({ stock: { food: 0 } })).toBe(HUNGRY_MUL);
    expect(fedMul(undefined)).toBe(1);
    expect(HUNGRY_MUL).toBeGreaterThan(0);
    expect(HUNGRY_MUL).toBeLessThan(1);
  });

  it('a village out of food works slower, never stops; food back → full speed; workshops take no food', () => {
    const run = (food: number) => {
      const r = room();
      const s = r.game.state;
      const v = s.villages[0]!;
      expect(r.command('dad', { type: 'jobStart', site: site(s), units: 400, txId: 'a' } as never).ok).toBe(true);
      v.stock.food = food;
      work(s, 300);
      expect(v.stock.food).toBe(food); // the workshop itself never eats the stock
      return { n: boxed(s), view: jobView(s, 'dad', site(s)) };
    };
    const fed = run(50);
    const hungry = run(0);
    expect(fed.view.fed).toEqual({ ok: true, mul: 1 });
    expect(hungry.view.fed).toEqual({ ok: false, mul: HUNGRY_MUL });
    expect(hungry.n).toBeGreaterThan(0);
    expect(hungry.n).toBeLessThan(fed.n);
    expect(hungry.n).toBeGreaterThanOrEqual(Math.floor(fed.n * HUNGRY_MUL) - 2);
    expect(hungry.view.jobs[0]!.eta).toBeGreaterThan(fed.view.jobs[0]!.eta);
  });
});
