/**
 * ITEMS IP2 — «Мои склады / My storage» read model:
 *  - every box the member owns (workshop, exchange goods, gear, work-order goods/coins/unique rows) shows up under its
 *    village with exactly the quantities the state holds; other members' boxes never appear;
 *  - open orders / lots / buy requests and running jobs are listed with their escrow; freight posted / carried too;
 *  - the claim commands it offers are the existing ones: run at that village they empty exactly what was shown into the
 *    bag (bag delta == view), the ledger is conserved, and from far away they are refused (nothing moves).
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { acct } from '../shared/market.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { ensureBook, exchangeHubs } from '../shared/orderbook.ts';
import type { LotBook } from '../shared/orderbook-lots.ts';
import { ensureProd } from '../shared/production.ts';
import { ensureWo } from '../shared/contracts.ts';
import { storageView } from '../shared/storage-view.ts';
import { itemQty } from '../shared/inventory.ts';
import type { GameState } from '../shared/types.ts';

function room(): { r: RoomSim; s: GameState; hub: string; far: string } {
  const r = new RoomSim({ seed: 7 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'jacqueline' });
  const s = r.game.state;
  s.familyMode = true;
  const [hub, far] = exchangeHubs(s) as [string, string];
  const v = s.villages.find((x) => x.id === hub)!;
  r.place('dad', v.center.x, v.center.z);
  r.place('kid', v.center.x, v.center.z);
  acct(s, 'dad')!.coins = 0;
  // holdings: workshop box at hub, exchange box at hub + far, gear box at far, work-order goods/coins/unique at hub
  const prod = ensureProd(s);
  prod.box.dad = { [`sawmill:${hub}`]: { plank: 12 } };
  prod.box.kid = { [`sawmill:${hub}`]: { plank: 99 } };
  const b = ensureBook(s) as LotBook & ReturnType<typeof ensureBook>;
  b.box.dad = { [hub]: { wood: 5, stone: 3 }, [far]: { fiber: 4 } };
  b.lotBox = { dad: { [far]: [{ id: 'axe' as never, qty: 1, uid: 'U-ip2-axe', g: 2, dur: 5 }] } };
  const wo = ensureWo(s);
  wo.box.dad = { [hub]: { wood: 7, coins: 30 } };
  wo.ubox.dad = { [hub]: [{ id: 'pick' as never, qty: 1, uid: 'U-ip2-pick', g: 1, dur: 3 }] };
  return { r, s, hub, far };
}

describe('IP2 my storage', () => {
  it('shows every box of the member under its village, exact quantities, nobody else’s', () => {
    const { s, hub, far } = room();
    expect(checkInvariants(s)).toEqual([]);
    const v = storageView(s, 'dad');
    expect(v.villages.map((x) => x.v)).toEqual([hub, far]); // the one you stand in first
    const h = v.villages[0]!;
    expect(h.near).toBe(true);
    expect(v.villages[1]!.near).toBe(false);
    expect(v.villages[1]!.dist).toBeGreaterThan(0);
    const sum = (src: string, item: string) => h.waiting.filter((l) => l.src === src && l.item === item).reduce((a, l) => a + l.qty, 0);
    expect(sum('workshop', 'plank')).toBe(12);
    expect(sum('exchange', 'wood')).toBe(5);
    expect(sum('exchange', 'stone')).toBe(3);
    expect(sum('orders', 'wood')).toBe(7);
    expect(sum('orders', 'pick')).toBe(1);
    expect(h.coins).toBe(30);
    expect(h.claims.map((c) => c.cmd.type).sort()).toEqual(['jobClaim', 'orderClaim', 'woClaim']);
    expect(v.villages[1]!.waiting.map((l) => [l.src, l.item, l.qty])).toEqual([
      ['exchange', 'fiber', 4],
      ['gear', 'axe', 1],
    ]);
    expect(v.totals).toMatchObject({ waiting: 12 + 5 + 3 + 7 + 1 + 4 + 1, coins: 30 });
    // the kid sees only her own sawmill box
    const k = storageView(s, 'kid');
    expect(k.villages).toHaveLength(1);
    expect(k.villages[0]!.waiting).toEqual([{ src: 'workshop', at: `sawmill:${hub}`, item: 'plank', qty: 99 }]);
  });

  it('claims offered are the real commands: here they empty exactly the view into the bag; far ones are refused', () => {
    const { r, s, hub, far } = room();
    const l0 = ledger(s);
    const before = storageView(s, 'dad');
    const here = before.villages.find((x) => x.v === hub)!;
    const bag0 = { plank: itemQty(acct(s, 'dad')!.inventory, 'plank' as never), wood: itemQty(acct(s, 'dad')!.inventory, 'wood' as never) };
    // far claims: refused, nothing moves
    for (const c of before.villages.find((x) => x.v === far)!.claims) expect(r.command('dad', { ...c.cmd, txId: `f-${c.cmd.type}` } as never).ok).toBe(false);
    expect(ledgerDiff(l0, ledger(s))).toEqual([]);
    let i = 0;
    for (const c of here.claims) expect(r.command('dad', { ...c.cmd, txId: `c${i++}` } as never).ok).toBe(true);
    const inv = acct(s, 'dad')!.inventory;
    expect(itemQty(inv, 'plank' as never) - bag0.plank).toBe(12);
    expect(itemQty(inv, 'wood' as never) - bag0.wood).toBe(12); // 5 exchange + 7 work order
    expect(itemQty(inv, 'stone' as never)).toBeGreaterThanOrEqual(3);
    expect(inv.some((x) => x.uid === 'U-ip2-pick')).toBe(true);
    expect(acct(s, 'dad')!.coins).toBe(30);
    expect(ledgerDiff(l0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
    const after = storageView(s, 'dad');
    expect(after.villages.map((x) => x.v)).toEqual([far]); // only the far boxes remain
    expect(after.totals.coins).toBe(0);
  });

  it('lists open orders, gear lots, buy requests, running jobs and freight with their escrow', () => {
    const { r, s, hub, far } = room();
    acct(s, 'dad')!.coins = 2000;
    acct(s, 'dad')!.inventory.push({ id: 'axe' as never, qty: 1, uid: 'U-ip2-axe2', g: 3, dur: 9 });
    acct(s, 'dad')!.inventory.push({ id: 'wood' as never, qty: 40 });
    expect(r.command('dad', { type: 'orderPlace', villageId: hub, item: 'wood', side: 'sell', price: 9, qty: 10, txId: 'o1' } as never).ok).toBe(true);
    expect(r.command('dad', { type: 'orderPlace', villageId: hub, item: 'stone', side: 'buy', price: 2, qty: 5, txId: 'o2' } as never).ok).toBe(true);
    expect(r.command('dad', { type: 'lotList', villageId: hub, uid: 'U-ip2-axe2', price: 50, txId: 'l1' } as never).ok).toBe(true);
    expect(r.command('dad', { type: 'lotReq', villageId: hub, item: 'pick', minG: 1, price: 40, txId: 'q1' } as never).ok).toBe(true);
    expect(r.command('dad', { type: 'jobStart', site: `sawmill:${hub}`, units: 2, txId: 'j1' } as never).ok).toBe(true);
    const h = storageView(s, 'dad').villages.find((x) => x.v === hub)!;
    expect(h.onSale).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'order', item: 'wood', qty: 10, price: 9 }), expect.objectContaining({ kind: 'lot', item: 'axe', price: 50, g: 3 })]));
    const buy = h.buying.find((x) => x.kind === 'order')!;
    expect(buy).toMatchObject({ item: 'stone', qty: 5, price: 2 });
    expect(buy.coins).toBeGreaterThanOrEqual(10);
    expect(h.buying.find((x) => x.kind === 'req')).toMatchObject({ item: 'pick', minG: 1, price: 40 });
    expect(h.jobs).toHaveLength(1);
    expect(h.jobs[0]).toMatchObject({ site: `sawmill:${hub}`, units: 2 });
    expect(h.jobs[0]!.eta).toBeGreaterThanOrEqual(0);
    expect(storageView(s, 'kid').villages.find((x) => x.v === hub)?.onSale ?? []).toEqual([]);
    // freight: posted by dad, then carried by the kid
    expect(r.command('dad', { type: 'frPost', from: hub, dest: far, item: 'wood', qty: 20, pay: 20, col: 30, txId: 'fr1' } as never).ok).toBe(true);
    const fp = storageView(s, 'dad').freight;
    expect(fp).toEqual([expect.objectContaining({ role: 'posted', from: hub, dest: far, item: 'wood', qty: 20, taken: false })]);
    acct(s, 'kid')!.coins = 500;
    expect(r.command('kid', { type: 'frAccept', id: fp[0]!.id, txId: 'fa1' } as never).ok).toBe(true);
    expect(storageView(s, 'kid').freight).toEqual([expect.objectContaining({ role: 'carrying', taken: true })]);
    expect(storageView(s, 'dad').freight[0]).toMatchObject({ role: 'posted', taken: true });
  });
});
