/**
 * ITEMS E10: player work orders. Full pay escrowed at posting; partial deliveries paid per unit from the escrow; goods
 * wait in the poster's box (unique items keep their uid); grade / broken / named-contractor / location / self checks;
 * cancel and expiry (poster offline) refund the rest; delivery gives no XP; guards change nothing; the ledger is exact.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { ensureWo, woView, WO_MAX_OPEN, WO_TTL_MIN } from '../shared/contracts.ts';
import type { GameState, InvStack } from '../shared/types.ts';

const IDS = ['dad', 'kid'] as const;
const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(): RoomSim {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  for (const [i, id] of IDS.entries()) {
    r.place(id, v.center.x + i, v.center.z);
    acc(s, id).coins = 1000;
    addItem(acc(s, id).inventory, 'wood' as never, 200);
  }
  return r;
}
const V = (r: RoomSim) => r.game.state.villages[0]!.id;
let n = 0;
const tx = () => `w${n++}`;
const post = (r: RoomSim, who: string, extra: Record<string, unknown>) => r.command(who, { type: 'woPost', villageId: V(r), item: 'wood', qty: 50, pay: 3, txId: tx(), ...extra } as never);
const deliver = (r: RoomSim, who: string, id: string, extra: Record<string, unknown>) => r.command(who, { type: 'woDeliver', id, txId: tx(), ...extra } as never);
const order = (s: GameState) => ensureWo(s).orders[0]!;
const plain = (s: GameState, id: string, item = 'wood') => itemQty(acc(s, id).inventory, item as never);

describe('E10 work orders', () => {
  it('post escrows the pay; partial deliveries are paid per unit; goods wait in the box; claim; ledger exact', () => {
    const r = room();
    const s = r.game.state;
    const L0 = ledger(s);
    post(r, 'dad', {});
    expect(acc(s, 'dad').coins).toBe(1000 - 150);
    const id = order(s).id;
    deliver(r, 'kid', id, { qty: 30 });
    expect(acc(s, 'kid').coins).toBe(1000 + 90);
    expect(plain(s, 'kid')).toBe(itemQty(acc(s, 'kid').inventory, 'wood' as never));
    expect(order(s)).toMatchObject({ filled: 30, esc: 60 });
    expect(woView(s, 'kid', V(r)).orders[0]).toMatchObject({ left: 20, canDeliver: 20 });
    deliver(r, 'kid', id, { qty: 25 }); // more than left: refused
    expect(order(s).filled).toBe(30);
    deliver(r, 'kid', id, { qty: 20 });
    expect(ensureWo(s).orders.length).toBe(0);
    expect(woView(s, 'dad', V(r)).box).toEqual({ wood: 50 });
    const w0 = plain(s, 'dad');
    r.command('dad', { type: 'woClaim', villageId: V(r), txId: 'cl1' } as never);
    expect(plain(s, 'dad')).toBe(w0 + 50);
    expect(acc(s, 'kid').coins - 1000).toBe(150);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('who may deliver: never the poster; only the named member; only at the order village', () => {
    const r = room();
    const s = r.game.state;
    r.join('mom', { profile: 'adult', char: 'hero' });
    const v = s.villages[0]!;
    r.place('mom', v.center.x, v.center.z + 1);
    addItem(acc(s, 'mom').inventory, 'wood' as never, 50);
    post(r, 'dad', { to: 'kid', qty: 10 });
    const id = order(s).id;
    deliver(r, 'dad', id, { qty: 1 });
    deliver(r, 'mom', id, { qty: 1 });
    expect(order(s).filled).toBe(0);
    const far = s.villages[1]!;
    r.place('kid', far.center.x, far.center.z);
    deliver(r, 'kid', id, { qty: 1 });
    expect(order(s).filled).toBe(0);
    r.place('kid', v.center.x + 1, v.center.z);
    deliver(r, 'kid', id, { qty: 1 });
    expect(order(s).filled).toBe(1);
    expect(woView(s, 'mom', V(r)).orders[0]).toMatchObject({ open: false, canDeliver: 0 });
  });

  it('graded orders take exact unique items (grade ≥ G, not broken) and keep the uid', () => {
    const r = room();
    const s = r.game.state;
    post(r, 'dad', { item: 'axe', qty: 2, pay: 40, g: 2 });
    const id = order(s).id;
    const kidInv = acc(s, 'kid').inventory;
    const low: InvStack = { id: 'axe' as never, qty: 1, g: 1, dur: 50, uid: 'iL' };
    const broken: InvStack = { id: 'axe' as never, qty: 1, g: 3, dur: 0, uid: 'iB' };
    const good: InvStack = { id: 'axe' as never, qty: 1, g: 3, dur: 40, uid: 'iG', by: 'kid' };
    kidInv.push(low, broken, good);
    deliver(r, 'kid', id, { uids: ['iL'] });
    deliver(r, 'kid', id, { uids: ['iB'] });
    deliver(r, 'kid', id, { uids: ['nope'] });
    deliver(r, 'kid', id, { qty: 1 }); // plain quantity is not accepted for a graded order
    expect(order(s).filled).toBe(0);
    const L0 = ledger(s);
    deliver(r, 'kid', id, { uids: ['iG'] });
    expect(order(s).filled).toBe(1);
    expect(kidInv.some((x) => x.uid === 'iG')).toBe(false);
    expect(ensureWo(s).ubox.dad![V(r)]).toEqual([{ ...good }]);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    r.command('dad', { type: 'woClaim', villageId: V(r), txId: 'cl2' } as never);
    expect(acc(s, 'dad').inventory.find((x) => x.uid === 'iG')).toMatchObject({ g: 3, dur: 40, by: 'kid' });
    expect(checkInvariants(s)).toEqual([]);
  });

  it('cancel refunds the unspent pay; delivered goods stay with the poster; a replay does nothing', () => {
    const r = room();
    const s = r.game.state;
    post(r, 'dad', { qty: 10, pay: 5 });
    const id = order(s).id;
    deliver(r, 'kid', id, { qty: 4 });
    r.command('dad', { type: 'woCancel', id, txId: 'cx' } as never);
    expect(acc(s, 'dad').coins).toBe(1000 - 20);
    expect(ensureWo(s).orders.length).toBe(0);
    expect(woView(s, 'dad', V(r)).box).toEqual({ wood: 4 });
    r.command('dad', { type: 'woCancel', id, txId: 'cx' } as never);
    expect(acc(s, 'dad').coins).toBe(1000 - 20);
    r.command('kid', { type: 'woCancel', id, txId: 'ck' } as never);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('expiry refunds the rest to an offline poster', () => {
    const r = room();
    const s = r.game.state;
    post(r, 'dad', { qty: 10, pay: 5, ttl: WO_TTL_MIN });
    deliver(r, 'kid', order(s).id, { qty: 3 });
    r.leave('dad');
    const L0 = ledger(s);
    s.simTime += WO_TTL_MIN + 1;
    r.advance(0.05);
    expect(ensureWo(s).orders.length).toBe(0);
    expect(acc(s, 'dad').coins).toBe(1000 - 15);
    expect(ledgerDiff(L0, ledger(s)).filter((d) => d.startsWith('coins'))).toEqual([]);
  });

  it('a delivery gives no XP or skill: only the real gathering / crafting does', () => {
    const r = room();
    const s = r.game.state;
    post(r, 'dad', { qty: 50 });
    const k = acc(s, 'kid');
    const before = JSON.stringify([k.skills, k.vitals.xp, k.vitals.level]);
    deliver(r, 'kid', order(s).id, { qty: 50 });
    expect(JSON.stringify([acc(s, 'kid').skills, acc(s, 'kid').vitals.xp, acc(s, 'kid').vitals.level])).toBe(before);
  });

  it('guards change nothing: bad input, no coins, limit, replay', () => {
    const r = room();
    const s = r.game.state;
    const snap = () => JSON.stringify([ledger(s), ensureWo(s).orders.length]);
    const b0 = snap();
    for (const bad of [{ qty: 0 }, { qty: 1000 }, { pay: 0 }, { pay: 1.5 }, { g: 2 }, { ttl: 5 }, { to: 'dad' }, { to: 'ghost' }, { item: 'trade_pack' }, { item: 'nope' }, { qty: 400, pay: 3 }])
      post(r, 'dad', bad);
    expect(snap()).toBe(b0);
    post(r, 'dad', { qty: 1, pay: 1, txId: 'same' });
    post(r, 'dad', { qty: 1, pay: 1, txId: 'same' });
    expect(ensureWo(s).orders.length).toBe(1);
    for (let i = 0; i < WO_MAX_OPEN + 2; i++) post(r, 'dad', { qty: 1, pay: 1 });
    expect(ensureWo(s).orders.length).toBe(WO_MAX_OPEN);
    expect(checkInvariants(s)).toEqual([]);
  });
});
