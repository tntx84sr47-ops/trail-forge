/**
 * ITEMS IQ4b — gear lots on the exchange (one exact unique item at a fixed price at a hub):
 *  - list at the hub: the row (uid, grade, condition, maker) leaves the bag whole and rests on the book; far → refused;
 *  - another member buys it from ANYWHERE: coins move now (price + 1 % / price − 1 %, fees sunk), the item waits in the
 *    buyer's gear box at that hub and is claimed only there, unchanged; nobody buys their own lot;
 *  - cancel / expiry put the item into the seller's gear box (never deleted, even broken);
 *  - replayed txIds do nothing; the ledger (units, uids, coins incl. fees) is conserved; it survives save → load.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { acct } from '../shared/market.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { exchangeHubs, feeOn } from '../shared/orderbook.ts';
import { lotsView, LOT_MAX_OPEN, type LotBook } from '../shared/orderbook-lots.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import { createGame } from '../shared/create-game.ts';
import type { GameState, InvStack } from '../shared/types.ts';

const AXE: InvStack = { id: 'axe' as never, qty: 1, g: 3, dur: 7, uid: 'U-iq4b-axe', by: 'dad' };

function room(): { r: RoomSim; s: GameState; hub: string; far: { x: number; z: number } } {
  const r = new RoomSim({ seed: 41 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'jacqueline' });
  const s = r.game.state;
  s.familyMode = true;
  const hub = exchangeHubs(s)[0]!;
  const v = s.villages.find((x) => x.id === hub)!;
  const other = s.villages.find((x) => x.id === exchangeHubs(s)[1])!;
  r.place('dad', v.center.x, v.center.z);
  r.place('kid', other.center.x, other.center.z); // the kid is at the OTHER hub, far away
  acct(s, 'dad')!.inventory.push({ ...AXE });
  acct(s, 'dad')!.coins = 100;
  acct(s, 'kid')!.coins = 500;
  return { r, s, hub, far: other.center };
}
const lb = (s: GameState) => (s.market as unknown as { book: LotBook }).book;
const bag = (s: GameState, pid: string) => acct(s, pid)!.inventory;

describe('IQ4b gear lots', () => {
  it('list → buy from afar → claim at the hub: the exact item moves, coins and fees add up, ledger conserved', () => {
    const { r, s, hub, far } = room();
    const l0 = ledger(s);
    expect(r.command('dad', { type: 'lotList', villageId: hub, uid: AXE.uid, price: 120, txId: 'L1' } as never)).toMatchObject({ ok: true });
    expect(bag(s, 'dad').some((x) => x.uid === AXE.uid)).toBe(false);
    expect(lb(s).lots).toHaveLength(1);
    // replay: nothing new
    r.command('dad', { type: 'lotList', villageId: hub, uid: AXE.uid, price: 120, txId: 'L1' } as never);
    expect(lb(s).lots).toHaveLength(1);
    const view = lotsView(s, 'kid', hub);
    expect(view.lots[0]).toMatchObject({ item: 'axe', g: 3, dur: 7, by: 'dad', price: 120, mine: false });
    // the seller cannot buy their own lot
    expect(r.command('dad', { type: 'lotBuy', id: view.lots[0]!.id, txId: 'B0' } as never).ok).toBe(false);
    // the kid buys from the other hub
    const fee = feeOn(120);
    expect(r.command('kid', { type: 'lotBuy', id: view.lots[0]!.id, txId: 'B1' } as never)).toMatchObject({ ok: true });
    r.command('kid', { type: 'lotBuy', id: view.lots[0]!.id, txId: 'B1' } as never); // replay
    expect(acct(s, 'kid')!.coins).toBe(500 - 120 - fee);
    expect(acct(s, 'dad')!.coins).toBe(100 + 120 - fee);
    expect(lb(s).lots).toHaveLength(0);
    expect(lotsView(s, 'kid', hub).box).toEqual([{ uid: AXE.uid, item: 'axe', g: 3, dur: 7 }]);
    expect(lotsView(s, 'kid', hub).recent[0]).toMatchObject({ item: 'axe', g: 3, price: 120 });
    // claiming far from the hub is refused; at the hub the exact row arrives
    expect(r.command('kid', { type: 'lotClaim', villageId: hub, txId: 'C0' } as never).ok).toBe(false);
    const v = s.villages.find((x) => x.id === hub)!;
    r.place('kid', v.center.x, v.center.z);
    expect(r.command('kid', { type: 'lotClaim', villageId: hub, txId: 'C1' } as never)).toMatchObject({ ok: true });
    const got = bag(s, 'kid').find((x) => x.uid === AXE.uid)!;
    expect(got).toMatchObject({ id: 'axe', g: 3, dur: 7, by: 'dad', qty: 1 });
    expect(far).toBeTruthy();
    expect(ledgerDiff(l0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('listing needs the hub and the item; open lots are capped; a broken item can be listed and comes back whole', () => {
    const { r, s, hub } = room();
    expect(r.command('kid', { type: 'lotList', villageId: hub, uid: AXE.uid, price: 5, txId: 'x1' } as never).ok).toBe(false); // not hers
    const far = exchangeHubs(s)[1]!;
    expect(r.command('dad', { type: 'lotList', villageId: far, uid: AXE.uid, price: 5, txId: 'x2' } as never).ok).toBe(false); // not at that hub
    expect(r.command('dad', { type: 'lotList', villageId: hub, uid: AXE.uid, price: 0, txId: 'x3' } as never).ok).toBe(false);
    for (let i = 0; i < LOT_MAX_OPEN + 1; i++) bag(s, 'dad').push({ id: 'pick' as never, qty: 1, g: 1, dur: 0, uid: `U-p${i}` });
    let ok = 0;
    for (let i = 0; i < LOT_MAX_OPEN + 1; i++) if (r.command('dad', { type: 'lotList', villageId: hub, uid: `U-p${i}`, price: 9, txId: `p${i}` } as never).ok) ok++;
    expect(ok).toBe(LOT_MAX_OPEN);
    expect(bag(s, 'dad').some((x) => x.uid === `U-p${LOT_MAX_OPEN}`)).toBe(true);
    // cancel → seller's gear box, then claim: the broken pickaxe is back, dur 0, still repairable (never deleted)
    const id = lotsView(s, 'dad', hub).lots.find((l) => l.mine)!.id;
    expect(r.command('dad', { type: 'lotCancel', id, txId: 'c1' } as never)).toMatchObject({ ok: true });
    expect(r.command('kid', { type: 'lotCancel', id: lotsView(s, 'dad', hub).lots[0]!.id, txId: 'c2' } as never).ok).toBe(false); // not hers
    expect(lotsView(s, 'dad', hub).box).toHaveLength(1);
    expect(r.command('dad', { type: 'lotClaim', villageId: hub, txId: 'c3' } as never)).toMatchObject({ ok: true });
    expect(bag(s, 'dad').filter((x) => x.uid?.startsWith('U-p')).length).toBe(2);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('not enough coins → nothing moves; expiry returns the item to the seller box', () => {
    const { r, s, hub } = room();
    r.command('dad', { type: 'lotList', villageId: hub, uid: AXE.uid, price: 900, ttl: 60, txId: 'e1' } as never);
    const id = lb(s).lots![0]!.id;
    expect(r.command('kid', { type: 'lotBuy', id, txId: 'e2' } as never).ok).toBe(false);
    expect(acct(s, 'kid')!.coins).toBe(500);
    for (let i = 0; i < 90 * 20; i++) r.advance(0.05);
    expect(lb(s).lots).toHaveLength(0);
    expect(lotsView(s, 'dad', hub).box.map((x) => x.uid)).toEqual([AXE.uid]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('lots and gear boxes survive save → load; an old save without lots loads clean', () => {
    const { r, s, hub } = room();
    r.command('dad', { type: 'lotList', villageId: hub, uid: AXE.uid, price: 50, txId: 's1' } as never);
    const g2 = createGame({ seed: 41 });
    applySaveBlob(g2.state, deserializeSave(serializeState(s))!);
    const b2 = (g2.state.market as { book?: LotBook }).book;
    expect(b2?.lots?.[0]?.row).toMatchObject({ uid: AXE.uid, g: 3, dur: 7 });
    const g3 = createGame({ seed: 41 });
    g3.tick(0.1);
    expect(lotsView(g3.state, g3.state.activeId, hub)).toMatchObject({ lots: [], box: [], recent: [] });
  });
});

describe('IQ4c gear buy requests and watchlist', () => {
  const req = (r: RoomSim, pid: string, hub: string, item: string, minG: number, price: number, txId: string) =>
    r.command(pid, { type: 'lotReq', villageId: hub, item, minG, price, txId } as never);

  it('a resting request fills when a matching lot is listed (at the request price), escrow and fees add up', () => {
    const { r, s, hub } = room();
    bag(s, 'dad').push({ id: 'axe' as never, qty: 1, g: 0, dur: 30, uid: 'U-std' });
    const l0 = ledger(s);
    // the kid (at the other hub) asks for any Superior+ axe up to 150
    expect(req(r, 'kid', hub, 'axe', 2, 150, 'q1')).toMatchObject({ ok: true });
    req(r, 'kid', hub, 'axe', 2, 150, 'q1'); // replay
    expect(lb(s).lotReqs).toHaveLength(1);
    expect(acct(s, 'kid')!.coins).toBe(500 - 150 - feeOn(150));
    expect(lotsView(s, 'dad', hub).reqs[0]).toMatchObject({ item: 'axe', minG: 2, price: 150, mine: false });
    // a Standard axe does not fill it
    r.command('dad', { type: 'lotList', villageId: hub, uid: 'U-std', price: 20, txId: 'q2' } as never);
    expect(lb(s).lotReqs).toHaveLength(1);
    // the Epic axe at 100 fills it — at 150 (the request was there first)
    r.command('dad', { type: 'lotList', villageId: hub, uid: AXE.uid, price: 100, txId: 'q3' } as never);
    expect(lb(s).lotReqs).toHaveLength(0);
    expect(acct(s, 'kid')!.coins).toBe(500 - 150 - feeOn(150));
    expect(acct(s, 'dad')!.coins).toBe(100 + 150 - feeOn(150));
    expect(lotsView(s, 'kid', hub).box.map((x) => x.uid)).toEqual([AXE.uid]);
    expect(lb(s).lots!.map((l) => l.row.uid)).toEqual(['U-std']);
    expect(ledgerDiff(l0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('a new request fills from the cheapest matching lot at its price and refunds the rest; never from own lots', () => {
    const { r, s, hub } = room();
    bag(s, 'dad').push({ id: 'axe' as never, qty: 1, g: 4, dur: 50, uid: 'U-leg' });
    r.command('dad', { type: 'lotList', villageId: hub, uid: 'U-leg', price: 90, txId: 'n1' } as never);
    r.command('dad', { type: 'lotList', villageId: hub, uid: AXE.uid, price: 60, txId: 'n2' } as never);
    // the seller's own request never takes his lots
    acct(s, 'dad')!.coins = 1000;
    req(r, 'dad', hub, 'axe', 0, 200, 'n3');
    expect(lb(s).lots).toHaveLength(2);
    expect(r.command('dad', { type: 'lotReqCancel', id: lb(s).lotReqs![0]!.id, txId: 'n4' } as never)).toMatchObject({ ok: true });
    expect(acct(s, 'dad')!.coins).toBe(1000);
    // the kid asks for Superior+ ≤ 100: the 60 one (grade 3) is cheapest
    req(r, 'kid', hub, 'axe', 2, 100, 'n5');
    expect(acct(s, 'kid')!.coins).toBe(500 - 60 - feeOn(60));
    expect(lb(s).lots!.map((l) => l.row.uid)).toEqual(['U-leg']);
    expect(lb(s).lotReqs).toHaveLength(0);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('expiry refunds the whole escrow; bad items / grades refused; open lots + requests share the cap', () => {
    const { r, s, hub } = room();
    expect(req(r, 'kid', hub, 'wood', 0, 5, 'b1').ok).toBe(false); // not gear
    expect(req(r, 'kid', hub, 'axe', 5, 5, 'b2').ok).toBe(false);
    expect(req(r, 'kid', hub, 'axe', 0, 9999, 'b3').ok).toBe(false); // not enough coins
    r.command('kid', { type: 'lotReq', villageId: hub, item: 'pick', minG: 1, price: 40, ttl: 60, txId: 'b4' } as never);
    for (let i = 0; i < 90 * 20; i++) r.advance(0.05);
    expect(lb(s).lotReqs).toHaveLength(0);
    expect(acct(s, 'kid')!.coins).toBe(500);
    let ok = 0;
    for (let i = 0; i < LOT_MAX_OPEN + 2; i++) if (req(r, 'kid', hub, 'axe', 0, 1, `cap${i}`).ok) ok++;
    expect(ok).toBe(LOT_MAX_OPEN);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('watchlist: ★ an item, a toast to the watcher (not the seller) when one is listed; un-★ stops it', () => {
    const { r, s, hub } = room();
    expect(r.command('kid', { type: 'lotWatch', item: 'axe', on: true } as never)).toMatchObject({ ok: true });
    expect(r.command('kid', { type: 'lotWatch', item: 'wood', on: true } as never).ok).toBe(false);
    expect(lotsView(s, 'kid', hub).watch).toEqual(['axe']);
    r.takeEvents();
    r.command('dad', { type: 'lotList', villageId: hub, uid: AXE.uid, price: 70, txId: 'w1' } as never);
    const out = r.takeEvents();
    expect((out.byPlayer.kid ?? []).some((e) => (e as { key?: string }).key === 'toast.lot_watch')).toBe(true);
    expect((out.byPlayer.dad ?? []).some((e) => (e as { key?: string }).key === 'toast.lot_watch')).toBe(false);
    r.command('kid', { type: 'lotWatch', item: 'axe', on: false } as never);
    expect(lotsView(s, 'kid', hub).watch).toEqual([]);
  });
});
