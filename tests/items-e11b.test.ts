/**
 * ITEMS E11b: freight quotes use real road metres in world v2 (WORLD routeLength) and suggest a delivery time; a hauler can
 * take the load straight onto the family cart and deliver from bag + cart; the cart's goods are part of the ledger now
 * (before, loading the cart looked like goods vanishing to the invariant checker).
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { createGame } from '../shared/create-game.ts';
import { addItem } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { ensureFr, frQuote, FR_DUR_MAX, FR_DUR_MIN, FR_ROAD } from '../shared/freight.ts';
import { ensureWo } from '../shared/contracts.ts';
import { routeLength } from '../shared/world/route-length.ts';
import { CART_CAPACITY } from '../shared/trade-route.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(worldV?: 2) {
  const r = new RoomSim({ seed: 5, ...(worldV ? { worldV } : {}) } as never);
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  for (const id of ['dad', 'kid']) {
    acc(s, id).coins = 1000;
    addItem(acc(s, id).inventory, 'wood' as never, 200);
  }
  return r;
}
const vA = (s: GameState) => s.villages[0]!;
const vB = (s: GameState) => s.villages[1]!;
const at = (r: RoomSim, who: string, v: { center: { x: number; z: number } }) => r.place(who, v.center.x, v.center.z);
/** The family cart next to `who`. */
function cartBy(r: RoomSim, who: string) {
  const s = r.game.state;
  const p = acc(s, who).player.position;
  s.cart = { id: 'cart1', x: p.x + 1, y: p.y, z: p.z, yaw: 0, hitchedHorseId: null, cargo: {} };
  return s.cart;
}
let n = 0;
const tx = () => `e11b-${n++}`;

describe('E11b freight quotes', () => {
  it('world v2: road metres over the trail graph (never shorter than the straight line); world v1: straight × 1.25', () => {
    const r2 = room(2);
    const s2 = r2.game.state;
    expect(s2.worldV).toBe(2);
    const q2 = frQuote(s2, vA(s2).id, vB(s2).id, 'wood', 50)!;
    const road = routeLength(vA(s2).center, vB(s2).center)!;
    expect(q2.road).toBe(true);
    expect(q2.m).toBe(Math.round(road));
    expect(q2.m).toBeGreaterThanOrEqual(Math.floor(Math.hypot(vA(s2).center.x - vB(s2).center.x, vA(s2).center.z - vB(s2).center.z)));
    const s1 = room().game.state;
    const q1 = frQuote(s1, vA(s1).id, vB(s1).id, 'wood', 50)!;
    expect(q1.road).toBe(false);
    expect(q1.m).toBe(Math.round(Math.hypot(vA(s1).center.x - vB(s1).center.x, vA(s1).center.z - vB(s1).center.z) * FR_ROAD));
  });

  it('suggested delivery time grows with distance, whole minutes, inside the allowed range', () => {
    const s = room(2).game.state;
    let prev = 0;
    const qs = s.villages.slice(1).map((v) => frQuote(s, vA(s).id, v.id, 'wood', 10)!).sort((a, b) => a.m - b.m);
    for (const q of qs) {
      expect(q.dur % 60).toBe(0);
      expect(q.dur).toBeGreaterThanOrEqual(Math.max(FR_DUR_MIN, prev));
      expect(q.dur).toBeLessThanOrEqual(FR_DUR_MAX);
      prev = q.dur;
    }
  });
});

describe('E11b cart', () => {
  it('take onto the cart, deliver from bag + cart: ledger exact at every step, poster gets the goods', () => {
    const r = room();
    const s = r.game.state;
    at(r, 'dad', vA(s));
    at(r, 'kid', vA(s));
    const L0 = ledger(s);
    r.command('dad', { type: 'frPost', from: vA(s).id, dest: vB(s).id, item: 'stone', qty: 0, pay: 1, txId: tx() } as never); // bad: ignored
    addItem(acc(s, 'dad').inventory, 'stone' as never, 60);
    const L1 = ledger(s);
    r.command('dad', { type: 'frPost', from: vA(s).id, dest: vB(s).id, item: 'stone', qty: 60, pay: 30, col: 0, txId: tx() } as never);
    const id = ensureFr(s).jobs[0]!.id;
    const cart = cartBy(r, 'kid');
    r.command('kid', { type: 'frAccept', id, cart: true, txId: tx() } as never);
    expect(ensureFr(s).jobs[0]!.hauler).toBe('kid');
    expect(cart.cargo!.stone).toBe(60);
    expect(ledgerDiff(L1, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
    // unload 10 into the bag on the way (split load), drive to B with the cart, deliver
    r.command('kid', { type: 'cartUnload', item: 'stone', qty: 10 } as never);
    at(r, 'kid', vB(s));
    cartBy(r, 'kid').cargo = { stone: 50 }; // the cart drove along (moved next to the kid at B)
    const bag = acc(s, 'kid').inventory.filter((x) => x.id === 'stone' && x.uid === undefined).reduce((a, x) => a + x.qty, 0);
    expect(bag).toBeGreaterThanOrEqual(10);
    r.command('kid', { type: 'frDeliver', id, txId: tx() } as never);
    expect(ensureFr(s).jobs.length).toBe(0);
    expect(s.cart!.cargo!.stone ?? 0).toBe(50 - (60 - Math.min(60, bag))); // bag first, the rest from the cart
    expect(ensureWo(s).box.dad?.[vB(s).id]?.stone).toBe(60);
    expect(checkInvariants(s)).toEqual([]);
    void L0;
  });

  it('cart refused when it is far or too full; the bag path still works', () => {
    const r = room();
    const s = r.game.state;
    at(r, 'dad', vA(s));
    at(r, 'kid', vA(s));
    r.command('dad', { type: 'frPost', from: vA(s).id, dest: vB(s).id, item: 'wood', qty: 50, pay: 10, col: 0, txId: tx() } as never);
    const id = ensureFr(s).jobs[0]!.id;
    s.cart = null;
    r.command('kid', { type: 'frAccept', id, cart: true, txId: tx() } as never);
    expect(ensureFr(s).jobs[0]!.hauler).toBeUndefined();
    const c = cartBy(r, 'kid');
    c.cargo = { fiber: CART_CAPACITY - 10 };
    r.command('kid', { type: 'frAccept', id, cart: true, txId: tx() } as never);
    expect(ensureFr(s).jobs[0]!.hauler).toBeUndefined();
    r.command('kid', { type: 'frAccept', id, txId: tx() } as never);
    expect(ensureFr(s).jobs[0]!.hauler).toBe('kid');
    expect(c.cargo.wood ?? 0).toBe(0);
  });

  it('ledger: cart cargo counts (cartLoad no longer looks like goods vanishing)', () => {
    const g = createGame({ seed: 3 });
    const s = g.state;
    const p = s.player.position;
    s.cart = { id: 'c', x: p.x + 1, y: p.y, z: p.z, yaw: 0, hitchedHorseId: null, cargo: {} };
    const L0 = ledger(s);
    g.command({ type: 'cartLoad', item: 'wood', qty: 10 } as never);
    expect(s.cart.cargo!.wood).toBe(10);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
  });
});
