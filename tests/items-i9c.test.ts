/**
 * ITEMS I9c:
 *  - graded crop stacks in the player exchange: offered per (item, grade), checked at confirm, swapped whole with the grade
 *    kept; a grade you do not hold is refused; a full bag refuses; nothing moves before both confirm the same revision;
 *  - G143 pack binding (Grok changed shared/market.ts; this pins it in ITEMS tests): a pack bought for a chosen village pays
 *    only there; a bad / unfunded / full destination refuses the buy and moves nothing; cancel returns goods and refund.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { checkInvariants, ledger } from '../shared/invariants.ts';
import { gradedTotal } from '../shared/inventory.ts';
import { PACK_MIN_DIST, exchangeOf } from '../shared/market.ts';
import type { GameState, InvStack } from '../shared/types.ts';

const V = 'vegetables';
function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('mom', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  r.place('mom', v.center.x + 1, v.center.z);
  return { r, s };
}
const acct = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
const vegs = (s: GameState, id: string) => acct(s, id).inventory.filter((x) => x.id === V).map((x) => [x.g ?? null, x.qty]);

describe('I9c graded stacks in the player exchange', () => {
  it('Excellent for Good: both confirm the same revision, grades swap whole; the ledger per grade is conserved', () => {
    const { r, s } = room();
    acct(s, 'dad').inventory.push({ id: V, qty: 4, g: 2 } as InvStack);
    acct(s, 'mom').inventory.push({ id: V, qty: 6, g: 1 } as InvStack, { id: V, qty: 1, g: 2 } as InvStack);
    const l0 = JSON.stringify(ledger(s));
    expect(r.command('dad', { type: 'exchangeOpen', with: 'mom', txId: 'o' } as never).ok).toBe(true);
    const x = () => exchangeOf(s, 'dad')!;
    expect(r.command('dad', { type: 'exchangeOffer', id: x().id, items: {}, coins: 0, graded: [{ id: V, g: 2, qty: 3 }] } as never).ok).toBe(true);
    expect(r.command('mom', { type: 'exchangeOffer', id: x().id, items: {}, coins: 0, graded: [{ id: V, g: 1, qty: 5 }, { id: V, g: 1, qty: 1 }] } as never).ok).toBe(true);
    expect(x().offer.mom!.graded).toEqual([{ id: V, g: 1, qty: 6 }]); // summed per grade
    const rev = x().rev;
    r.command('dad', { type: 'exchangeConfirm', id: x().id, rev } as never);
    expect(vegs(s, 'dad')).toEqual([[2, 4]]); // nothing moves on one confirm
    r.command('mom', { type: 'exchangeConfirm', id: x().id, rev } as never);
    expect(exchangeOf(s, 'dad')).toBeFalsy();
    expect(vegs(s, 'dad')).toEqual([[2, 1], [1, 6]]);
    expect(gradedTotal(acct(s, 'mom').inventory, V, 2)).toBe(4); // 1 + 3, merged with her own Excellent
    expect(gradedTotal(acct(s, 'mom').inventory, V, 1)).toBe(0);
    expect(JSON.stringify(ledger(s))).toBe(l0);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('a grade you do not hold is refused; junk entries are dropped; if the stack is gone by confirm, nothing moves', () => {
    const { r, s } = room();
    acct(s, 'dad').inventory.push({ id: V, qty: 2, g: 1 } as InvStack);
    r.command('dad', { type: 'exchangeOpen', with: 'mom', txId: 'o2' } as never);
    const x = () => exchangeOf(s, 'dad')!;
    r.command('dad', { type: 'exchangeOffer', id: x().id, items: {}, coins: 0, graded: [{ id: V, g: 2, qty: 1 }] } as never);
    expect(x().offer.dad!.graded).toBeUndefined();
    r.command('dad', { type: 'exchangeOffer', id: x().id, items: {}, coins: 0, graded: [{ id: V, g: 1, qty: 9 }] } as never);
    expect(x().offer.dad!.graded).toBeUndefined();
    r.command('dad', { type: 'exchangeOffer', id: x().id, items: {}, coins: 0, graded: [{ id: 'nope', g: 1, qty: 1 }, { id: V, g: 9, qty: 1 }, { id: V, g: 1, qty: 2 }] } as never);
    expect(x().offer.dad!.graded).toEqual([{ id: V, g: 1, qty: 2 }]);
    const rev = x().rev;
    acct(s, 'dad').inventory = acct(s, 'dad').inventory.filter((q) => q.id !== V); // eaten meanwhile
    const l0 = JSON.stringify(ledger(s));
    r.command('dad', { type: 'exchangeConfirm', id: x().id, rev } as never);
    r.command('mom', { type: 'exchangeConfirm', id: x().id, rev } as never);
    expect(JSON.stringify(ledger(s))).toBe(l0);
    expect(vegs(s, 'mom')).toEqual([]);
  });
});

describe('G143 pack bound to a chosen village (pinned in ITEMS)', () => {
  function packRoom() {
    const { r, s } = room();
    for (const v of s.villages) v.stock.coins = 2000;
    const vs = s.villages;
    const from = vs[0]!;
    const far = vs.filter((v) => Math.hypot(v.center.x - from.center.x, v.center.z - from.center.z) >= PACK_MIN_DIST);
    expect(far.length).toBeGreaterThanOrEqual(2);
    from.stock.wood = 60;
    acct(s, 'dad').coins = 500;
    acct(s, 'dad').labor.points = 100;
    return { r, s, from, to: far[0]!, other: far[1]! };
  }
  it('a pack bought for village A is refused at village B (nothing changes) and pays at A', () => {
    const { r, s, from, to, other } = packRoom();
    expect(r.command('dad', { type: 'packBuy', villageId: from.id, key: 'wood', to: to.id, txId: 'b1' } as never).ok).toBe(true);
    expect(s.market.packs.dad!.to).toBe(to.id);
    r.place('dad', other.center.x, other.center.z);
    const l0 = JSON.stringify([ledger(s), s.market.packs]);
    r.command('dad', { type: 'packDeliver', txId: 'd1' } as never);
    expect(JSON.stringify([ledger(s), s.market.packs])).toBe(l0);
    r.place('dad', to.center.x, to.center.z);
    const c0 = acct(s, 'dad').coins;
    expect(r.command('dad', { type: 'packDeliver', txId: 'd2' } as never).ok).toBe(true);
    expect(s.market.packs.dad).toBeUndefined();
    expect(acct(s, 'dad').coins).toBeGreaterThan(c0);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('buy refusals move nothing: the same village, an unfunded or a full destination', () => {
    const { r, s, from, to } = packRoom();
    const snap = () => JSON.stringify([ledger(s), s.market.packs, acct(s, 'dad').labor.points]);
    const refused = (tx: string, dest: string) => {
      const s0 = snap();
      r.command('dad', { type: 'packBuy', villageId: from.id, key: 'wood', to: dest, txId: tx } as never);
      expect(snap(), tx).toBe(s0);
    };
    refused('x1', from.id);
    to.stock.coins = 0;
    refused('x2', to.id);
    to.stock.coins = 2000;
    to.stock.wood = to.stockCap;
    refused('x3', to.id);
  });
  it('cancel gives the goods back to the source village and refunds what it can; save / load keeps the binding', () => {
    const { r, s, from, to } = packRoom();
    r.command('dad', { type: 'packBuy', villageId: from.id, key: 'wood', to: to.id, txId: 'b2' } as never);
    const r2 = new RoomSim({ seed: 5, save: r.save() });
    expect(r2.game.state.market.packs.dad?.to).toBe(to.id);
    const l0 = ledger(s);
    expect(r.command('dad', { type: 'packCancel', txId: 'c1' } as never).ok).toBe(true);
    expect(s.market.packs.dad).toBeUndefined();
    const l1 = ledger(s);
    expect(l1.coins).toBe(l0.coins);
    expect(l1.units).toEqual(l0.units);
  });
});
