/**
 * ITEMS I-E10 — the village smith repairs workshop tools for coins: same repair to 100 as I-E7, paid with coins
 * (materials' value × SMITH_FEE, whole coins) into the village treasury instead of the member's wood + scrap.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { itemPrice } from '../shared/economy.ts';
import { ensureProd, jobView } from '../shared/production.ts';
import { SITE_REPAIR_FULL, SMITH_FEE, siteCond, siteRepairCost, smithRepairCoins } from '../shared/site-upkeep.ts';

function room(coins: number): RoomSim {
  const r = new RoomSim({ seed: 4 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = coins;
  return r;
}

describe('I-E10 smith repair for coins', () => {
  it('price = materials value × SMITH_FEE, rounded up, ≥ 1; nothing to repair = 0', () => {
    const full = smithRepairCoins({ ...SITE_REPAIR_FULL }, itemPrice);
    const v = Object.entries(SITE_REPAIR_FULL).reduce((a, [k, n]) => a + itemPrice(k) * n, 0);
    expect(full).toBe(Math.ceil(v * SMITH_FEE));
    expect(full).toBeGreaterThan(v); // materials stay the cheaper path
    expect(smithRepairCoins({ wood: 1 }, () => 0.1)).toBe(1);
    expect(smithRepairCoins({}, itemPrice)).toBe(0);
  });

  it('pays coins to the village, takes no materials, tools back to 100, exactly once; no coins = refused', () => {
    const r = room(500);
    const s = r.game.state;
    const v = s.villages[0]!;
    const site = `sawmill:${v.id}`;
    addItem(s.inventory, 'wood' as never, 10);
    const wood0 = plainTotal(s.inventory, 'wood' as never);
    (ensureProd(s).wear ??= {})[site] = 20;
    const fee = smithRepairCoins(siteRepairCost(ensureProd(s), site), itemPrice);
    expect(jobView(s, 'dad', site).tools.smith).toBe(fee);
    const vc = v.stock.coins;
    expect(r.command('dad', { type: 'siteRepair', site, by: 'smith', txId: 's1' } as never).ok).toBe(true);
    expect(siteCond(ensureProd(s), site)).toBe(100);
    expect(s.coins).toBe(500 - fee);
    expect(v.stock.coins).toBe(vc + fee);
    expect(plainTotal(s.inventory, 'wood' as never)).toBe(wood0);
    // replay of the same tx and a repair with nothing to fix change nothing
    r.command('dad', { type: 'siteRepair', site, by: 'smith', txId: 's1' } as never);
    expect(s.coins).toBe(500 - fee);
    expect(r.command('dad', { type: 'siteRepair', site, by: 'smith', txId: 's2' } as never).ok).toBe(false);
    expect(jobView(s, 'dad', site).tools.smith).toBe(0);

    const poor = room(0);
    const ps = poor.game.state;
    const psite = `sawmill:${ps.villages[0]!.id}`;
    (ensureProd(ps).wear ??= {})[psite] = 0;
    expect(poor.command('dad', { type: 'siteRepair', site: psite, by: 'smith', txId: 'p' } as never).ok).toBe(false);
    expect(siteCond(ensureProd(ps), psite)).toBe(0);
  });
});
