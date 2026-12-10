/**
 * ITEMS I-G7 — keep the village fed: a bakery order with feed N sends its bread from my box into the village food store while
 * the store is below N (I-G6 prices, paid to the owner even when another member is active), the rest stays in my box; the
 * journal shows «fed the village» on the away card; only food recipes may carry it; coins and goods are accounted.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ensureProd, tickJobs } from '../shared/production.ts';
import { awayReport } from '../shared/production-log.ts';
import { autoFeed, FEED_TARGET_MAX, feedTargetOf } from '../shared/village-feed.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import type { GameState } from '../shared/types.ts';

function room(): RoomSim {
  const r = new RoomSim({ seed: 19 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === 'lakeside')!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 2000;
  addItem(s.inventory, 'flour' as never, 40);
  return r;
}
const vil = (s: GameState) => s.villages.find((x) => x.id === 'lakeside')!;
const work = (s: GameState, sec: number) => {
  for (let t = 0; t < sec; t += 5) {
    s.simTime += 5;
    tickJobs(s, { events: [] });
  }
};

describe('I-G7 keep the village fed', () => {
  it('validation: only food recipes, a sane target', () => {
    const r = room();
    const s = r.game.state;
    addItem(s.inventory, 'wood' as never, 20);
    expect([feedTargetOf(undefined), feedTargetOf(1), feedTargetOf(FEED_TARGET_MAX)]).toEqual([0, 1, FEED_TARGET_MAX]);
    expect([feedTargetOf(0), feedTargetOf(FEED_TARGET_MAX + 1), feedTargetOf(2.5)]).toEqual([null, null, null]);
    expect(r.command('dad', { type: 'jobStart', site: 'sawmill:lakeside', units: 1, feed: 20, txId: 'v1' } as never).ok).toBe(false); // planks are not food
    expect(r.command('dad', { type: 'jobStart', site: 'bakery:lakeside', units: 1, feed: 20, txId: 'v2' } as never).ok).toBe(true);
  });

  it('bread goes to the store while it is below the target; the rest waits in my box; owner paid; accounted', () => {
    const r = room();
    const s = r.game.state;
    const v = vil(s);
    v.stock.food = 0;
    v.stock.coins = 1000;
    const L0 = ledger(s);
    expect(r.command('dad', { type: 'jobStart', site: 'bakery:lakeside', units: 8, feed: 9, txId: 'k1' } as never).ok).toBe(true);
    const c0 = s.coins;
    work(s, 400);
    // 8 bread made; 3 bread (= 9 food) went to the store, 5 wait in my box (the village's own eating may pull a little more)
    expect(v.stock.food).toBeGreaterThan(0);
    const inBox = ensureProd(s).box.dad?.['bakery:lakeside']?.bread ?? 0;
    expect(inBox).toBeGreaterThanOrEqual(4);
    expect(inBox).toBeLessThanOrEqual(5);
    expect(s.coins).toBeGreaterThan(c0);
    const rep = awayReport(s, 'dad');
    expect(rep.fed.bread).toBe(8 - inBox);
    expect(rep.fedPay).toBe(s.coins - c0);
    expect(ledgerDiff(L0, ledger(s), { allow: ['flour', 'bread', 'meat'] })).toEqual([]);
  });

  it('pays the owner even when another member is the active one; a poor village or a full store moves nothing', () => {
    const r = room();
    r.join('mom', { profile: 'adult', char: 'hero' });
    const s = r.game.state;
    const v = vil(s);
    const p = ensureProd(s);
    ((p.box.dad ??= {})['bakery:lakeside'] ??= {}).bread = 4;
    v.stock.food = 0;
    v.stock.coins = 0;
    expect(autoFeed(s, p, 'dad', 'bakery:lakeside', v.id, 'bread', 30, { events: [] })).toBeNull(); // cannot pay
    v.stock.food = v.stockCap;
    v.stock.coins = 500;
    expect(autoFeed(s, p, 'dad', 'bakery:lakeside', v.id, 'bread', v.stockCap + 10, { events: [] })).toBeNull(); // full
    v.stock.food = 0;
    const dadAcct = s.activeId === 'dad' ? null : (s.slices as Record<string, { coins: number }>).dad;
    const before = dadAcct ? dadAcct.coins : s.coins;
    const res = autoFeed(s, p, 'dad', 'bakery:lakeside', v.id, 'bread', 30, { events: [] });
    expect(res?.n).toBe(4);
    const after = dadAcct ? (s.slices as Record<string, { coins: number }>).dad!.coins : s.coins;
    expect(after - before).toBe(res!.pay);
    expect(v.stock.food).toBe(12);
    expect(p.box.dad?.['bakery:lakeside']).toBeUndefined();
  });
});
