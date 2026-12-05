/**
 * ITEMS I7a: traders buy graded / durable items (before: only plain rows could be sold, spare or low-grade gear was worthless).
 * Price = cost value × trader rate × grade value × condition, at the shared online trader price (falls per sale, recovers).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { COND_MIN, GRADE_VALUE, costValue, resalePayAt, resaleQuote } from '../shared/resale.ts';
import { QUALITY_GEAR, type Grade } from '../shared/quality.ts';
import { itemMax } from '../shared/repair.ts';
import { RECIPES } from '../shared/data.ts';
import { TRADER_RATE, traderPay } from '../shared/economy.ts';
import { STOCK_ITEM, buyQuote, villageMarket } from '../shared/market.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { addItem } from '../shared/inventory.ts';
import type { GameState } from '../shared/types.ts';

function atTrader(seed = 5) {
  const g = createGame({ seed });
  const s = g.state;
  s.familyMode = true;
  const tr = s.npcs.find((n) => n.role === 'trader')!;
  s.player.position.x = tr.x + 1;
  s.player.position.z = tr.z;
  return g;
}
const give = (s: GameState, id: string, g: Grade, dur?: number) => {
  const uid = `t${s.inventory.length}_${id}_${g}_${dur ?? 'f'}`;
  s.inventory.push({ id: id as never, qty: 1, g, dur: dur ?? itemMax(id, g), uid });
  return uid;
};
let n = 0;
const sell = (g: ReturnType<typeof createGame>, uid: string, txId = `s${n++}`) => g.command({ type: 'sellUid', uid, txId } as never);

describe('I7a resale prices', () => {
  it('every graded item: worth a coin or more (broken too unless its inputs are worth < 1), more for a better grade and a better condition', () => {
    for (const id of QUALITY_GEAR) {
      let prev = 0;
      for (let gr = 0; gr <= 4; gr++) {
        const full = resalePayAt({ id, g: gr }, 0);
        const broken = resalePayAt({ id, g: gr, dur: 0 }, 0);
        const half = resalePayAt({ id, g: gr, dur: itemMax(id, gr as Grade) / 2 }, 0);
        expect(full, `${id} g${gr}`).toBeGreaterThanOrEqual(1);
        // cheap gear (gloves: 1 leather + 1 fiber) is worth < 1 coin broken: refused, kept (never paid more than its inputs)
        if (costValue(id) * TRADER_RATE * GRADE_VALUE[gr]! * COND_MIN >= 1) expect(broken, `${id} g${gr} broken`).toBeGreaterThanOrEqual(1);
        expect(half).toBeGreaterThanOrEqual(broken);
        expect(full).toBeGreaterThanOrEqual(half);
        expect(full, `${id} g${gr}`).toBeGreaterThanOrEqual(prev);
        prev = full;
      }
      expect(resalePayAt({ id, g: 4 }, 0)).toBeGreaterThan(resalePayAt({ id, g: 0 }, 0));
    }
    expect(GRADE_VALUE[0]).toBe(1);
    expect(COND_MIN).toBeGreaterThan(0);
  });

  it('a Standard item at full condition pays no more than its inputs sold raw (crafting alone mints nothing)', () => {
    for (const id of QUALITY_GEAR) {
      const r = RECIPES.find((x) => x.output === id && x.qty > 0)!;
      const raw = Object.entries(r.cost).reduce((a, [k, q]) => a + costValue(k) * (q ?? 0), 0) / r.qty;
      expect(resalePayAt({ id, g: 0 }, 0), id).toBeLessThanOrEqual(Math.floor(raw * TRADER_RATE + 1e-9));
    }
  });

  it('no counter → trader loop: a counter item always costs more than a trader pays back, even at the cheapest stock', () => {
    const g = createGame({ seed: 2 });
    for (const v of g.state.villages) {
      const m = villageMarket(g.state, v.id)!;
      for (const [key, id] of Object.entries(STOCK_ITEM)) {
        const save = m.stock[key as never];
        (m.stock as unknown as Record<string, number>)[key] = m.cap * 10; // flooded: the lowest price
        for (const q of [1, 5]) {
          const cost = buyQuote(m, key as never, q, 0.99);
          expect(cost, `${v.id} ${key}`).toBeGreaterThan(Math.max(traderPay(id, q, q), resalePayAt({ id, g: 0 }, 0) * q));
        }
        (m.stock as unknown as Record<string, number>)[key] = save;
      }
    }
  });
});

describe('I7a sellUid', () => {
  it('sells a graded item near a trader: coins in, the row out, the next one cheaper, replay changes nothing', () => {
    const g = atTrader();
    const s = g.state;
    const a = give(s, 'axe', 4);
    const b = give(s, 'axe', 4);
    const c0 = s.coins;
    const L0 = ledger(s);
    const q1 = resaleQuote(s, s.inventory.find((r) => r.uid === a)!);
    const t = 'sell-a';
    expect(sell(g, a, t)).toBe(true);
    expect(s.coins).toBe(c0 + q1);
    expect(s.inventory.some((r) => r.uid === a)).toBe(false);
    expect(ledgerDiff(L0, ledger(s), { coins: q1, allow: ['axe'] })).toEqual([]);
    expect(sell(g, a, t)).toBe(false);
    expect(s.coins).toBe(c0 + q1);
    const q2 = resaleQuote(s, s.inventory.find((r) => r.uid === b)!);
    expect(q2).toBeLessThan(q1);
    s.simTime += 6000; // recovers
    expect(resaleQuote(s, s.inventory.find((r) => r.uid === b)!)).toBe(q1);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('refused: far from a trader, worn gear, plain rows, trade packs; broken gear sells for less but sells', () => {
    const g = atTrader();
    const s = g.state;
    const boots = give(s, 'trail_boots', 2);
    g.command({ type: 'equipUid', uid: boots } as never);
    expect(s.equipment.feet).toBe('trail_boots');
    expect(sell(g, boots)).toBe(false); // worn: not in the bag
    s.inventory.push({ id: 'trade_pack' as never, qty: 1, uid: 'tp1' });
    expect(sell(g, 'tp1')).toBe(false);
    addItem(s.inventory, 'wood' as never, 5);
    expect(sell(g, 'nope')).toBe(false);
    const broken = give(s, 'pick', 1, 0);
    const c0 = s.coins;
    expect(sell(g, broken)).toBe(true);
    expect(s.coins - c0).toBe(resalePayAt({ id: 'pick', g: 1, dur: 0 }, 0));
    const far = give(s, 'hammer', 0);
    s.player.position.x += 500;
    expect(sell(g, far)).toBe(false);
    expect(s.inventory.some((r) => r.uid === far)).toBe(true);
    expect(g.events.some((e) => (e as { key?: string }).key === 'toast.resold')).toBe(true);
  });

  it('room: a member sells from their own bag and gets the coins; the other member is untouched', () => {
    const r = new RoomSim({ seed: 5 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'hero' } as never);
    const s = r.game.state;
    const tr = s.npcs.find((x) => x.role === 'trader')!;
    r.place('kid', tr.x + 1, tr.z);
    const kid = (s.activeId === 'kid' ? s : s.slices.kid) as unknown as GameState;
    kid.inventory.push({ id: 'cloth_hat' as never, qty: 1, g: 3, dur: itemMax('cloth_hat', 3), uid: 'kidhat' });
    const dadCoins = (s.activeId === 'dad' ? s : (s.slices.dad as unknown as GameState)).coins;
    const k0 = kid.coins;
    r.command('kid', { type: 'sellUid', uid: 'kidhat', txId: 'room-1' } as never);
    const kidNow = (s.activeId === 'kid' ? s : (s.slices.kid as unknown as GameState));
    expect(kidNow.coins).toBeGreaterThan(k0);
    expect(kidNow.inventory.some((x) => x.uid === 'kidhat')).toBe(false);
    expect((s.activeId === 'dad' ? s : (s.slices.dad as unknown as GameState)).coins).toBe(dadCoins);
    expect(checkInvariants(s)).toEqual([]);
  });
});
