/**
 * ITEMS I-E7 — workshop tool upkeep: finished work wears a workshop's tools (absent = 100, old saves fresh); from 60 %
 * up the crew works at full speed, below it slower down to a 50 % floor — production never stops; any member at the
 * workshop repairs it to 100 with wood + scrap in proportion to the wear (exactly once, far / short / dup change nothing);
 * the condition is saved with the world.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { ensureProd, jobView, tickJobs } from '../shared/production.ts';
import { SITE_LIFE, SITE_REPAIR_FULL, SHARP, SPEED_FLOOR, siteCond, siteRepairCost, siteSpeedMul, wearSite } from '../shared/site-upkeep.ts';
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
  addItem(s.inventory, 'scrap' as never, 10);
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

describe('I-E7 workshop tool upkeep', () => {
  it('speed curve: full from SHARP up, linear to the floor at 0, never 0', () => {
    expect(siteSpeedMul(100)).toBe(1);
    expect(siteSpeedMul(SHARP)).toBe(1);
    expect(siteSpeedMul(0)).toBe(SPEED_FLOOR);
    expect(siteSpeedMul(SHARP / 2)).toBeCloseTo((1 + SPEED_FLOOR) / 2, 9);
    for (let c = 0; c <= 100; c += 5) expect(siteSpeedMul(c)).toBeGreaterThanOrEqual(SPEED_FLOOR);
  });

  it('old saves start fresh; finished work wears the tools by its work-seconds', () => {
    const s = room().game.state;
    const p = ensureProd(s);
    expect(siteCond(p, site(s))).toBe(100);
    expect(siteRepairCost(p, site(s))).toEqual({});
    wearSite(p, site(s), SITE_LIFE / 4);
    expect(siteCond(p, site(s))).toBe(75);
    wearSite(p, site(s), SITE_LIFE * 9);
    expect(siteCond(p, site(s))).toBe(0);
  });

  it('worn tools slow a long job down but never stop it', () => {
    const r = room();
    const s = r.game.state;
    expect(r.command('dad', { type: 'jobStart', site: site(s), units: 500, txId: 'a' } as never)).toBeTruthy();
    work(s, 400); // fresh tools: 2 s/unit, one or two workers
    const fast = boxed(s);
    ensureProd(s).wear = { [site(s)]: 0 }; // worn out
    const before = boxed(s);
    work(s, 400);
    const slow = boxed(s) - before;
    expect(slow).toBeGreaterThan(0); // never stops
    expect(slow).toBeLessThan(fast); // but slower
    expect(slow).toBeGreaterThanOrEqual(Math.floor(fast * SPEED_FLOOR) - 2);
    expect(jobView(s, 'dad', site(s)).tools.cond).toBeLessThan(100);
  });

  it('repair: at the workshop, proportional wood + scrap, to 100, exactly once; far / short / nothing to fix change nothing', () => {
    const r = room();
    const s = r.game.state;
    const p = ensureProd(s);
    expect(r.command('dad', { type: 'siteRepair', site: site(s), txId: 'r0' } as never).ok).toBe(false); // fresh: nothing to fix
    p.wear = { [site(s)]: 50 };
    const cost = siteRepairCost(p, site(s));
    expect(cost).toEqual(Object.fromEntries(Object.entries(SITE_REPAIR_FULL).map(([k, n]) => [k, Math.ceil(n / 2)])));
    const w0 = itemQty(s.inventory, 'wood' as never);
    const sc0 = itemQty(s.inventory, 'scrap' as never);
    // far away
    const pos = { ...s.player.position };
    s.player.position.x += 500;
    expect(r.command('dad', { type: 'siteRepair', site: site(s), txId: 'r1' } as never).ok).toBe(false);
    s.player.position.x = pos.x;
    // not enough scrap
    const scrapRows = s.inventory.filter((x) => x.id === 'scrap');
    s.inventory = s.inventory.filter((x) => x.id !== 'scrap');
    expect(r.command('dad', { type: 'siteRepair', site: site(s), txId: 'r2' } as never).ok).toBe(false);
    s.inventory.push(...scrapRows);
    expect(siteCond(p, site(s))).toBe(50);
    // ok, then the same txId again is a no-op
    expect(r.command('dad', { type: 'siteRepair', site: site(s), txId: 'r3' } as never).ok).toBe(true);
    expect(siteCond(p, site(s))).toBe(100);
    expect(itemQty(s.inventory, 'wood' as never)).toBe(w0 - cost.wood!);
    expect(itemQty(s.inventory, 'scrap' as never)).toBe(sc0 - cost.scrap!);
    p.wear![site(s)] = 10;
    expect(r.command('dad', { type: 'siteRepair', site: site(s), txId: 'r3' } as never).ok).toBe(false);
    expect(siteCond(p, site(s))).toBe(10);
  });

  it('the condition is saved with the world', () => {
    const r = room();
    const s = r.game.state;
    ensureProd(s).wear = { [site(s)]: 42 };
    const save = r.save();
    const r2 = new RoomSim({ seed: 4, save });
    expect(siteCond(ensureProd(r2.game.state), site(r2.game.state))).toBe(42);
  });
});
