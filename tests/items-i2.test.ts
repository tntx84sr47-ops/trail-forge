/**
 * ITEMS I2 regressions found by the invariant fuzzer (tests/items-fuzz.test.ts):
 *  1. Worn gear was ONE set for the whole room (equipment / equipQ were not per-member fields): when the child put on
 *     boots, they landed in whichever member's fields were on top, and the father could take them off into his bag.
 *     Now each member wears their own gear; old rooms keep the shared set with the top member and nobody loses anything.
 *  2. Parcel postage vanished (a 2-coin sink). It now pays the village post, so coins are conserved.
 * Plus: the checker itself reports planted duplicates, bad durability and negative coins.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { checkInvariants, holdings, ledger, ledgerDiff } from '../shared/invariants.ts';
import { POSTAGE } from '../shared/market.ts';
import { sliceWorn } from '../shared/repair.ts';
import type { GameState, InvStack } from '../shared/types.ts';

const inv = (s: GameState, id: string): InvStack[] => (id === s.activeId ? s.inventory : s.slices[id]!.inventory);
const worn = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));

function room(): RoomSim {
  const r = new RoomSim({ seed: 3 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' });
  r.game.state.familyMode = true;
  return r;
}

describe('I2: worn gear belongs to one member', () => {
  it('the child equips boots; the father cannot take them off; both keep their own gear through save / load', () => {
    const r = room();
    const s = () => r.game.state;
    inv(s(), 'kid').push({ id: 'trail_boots', qty: 1 } as InvStack);
    r.advance(1.2); // durable rows become instances
    const boots = inv(s(), 'kid').find((x) => x.id === 'trail_boots')!;
    expect(boots.uid).toBeTruthy();
    const dad0 = holdings(s(), 'dad');
    r.command('kid', { type: 'equipUid', uid: boots.uid } as never);
    expect(worn(s(), 'kid').equipment.feet).toBe('trail_boots');
    expect(worn(s(), 'kid').equipQ?.feet?.uid).toBe(boots.uid);
    expect(worn(s(), 'dad').equipment.feet).toBeUndefined();
    expect(holdings(s(), 'dad')).toBe(dad0);

    r.command('dad', { type: 'unequip', slot: 'feet' });
    expect(inv(s(), 'dad').some((x) => x.uid === boots.uid)).toBe(false);
    expect(worn(s(), 'kid').equipQ?.feet?.uid).toBe(boots.uid);

    const r2 = new RoomSim({ seed: 3, save: r.save() });
    r2.join('dad', { profile: 'adult', char: 'hero' });
    r2.join('kid', { profile: 'child', char: 'hero' });
    expect(worn(r2.game.state, 'kid').equipQ?.feet?.uid).toBe(boots.uid);
    expect(worn(r2.game.state, 'dad').equipment.feet).toBeUndefined();
    r2.command('kid', { type: 'unequip', slot: 'feet' });
    expect(inv(r2.game.state, 'kid').some((x) => x.uid === boots.uid)).toBe(true);
    expect(checkInvariants(r2.game.state)).toEqual([]);
  });

  it('an old room (one shared worn set, slices without gear fields) loads: the set stays, nothing is lost', () => {
    const r = room();
    const s = r.game.state;
    inv(s, s.activeId).push({ id: 'trail_boots', qty: 1 } as InvStack);
    r.advance(1.2);
    const top = s.activeId;
    const b = inv(s, top).find((x) => x.id === 'trail_boots')!;
    r.command(top, { type: 'equipUid', uid: b.uid } as never);
    const j = JSON.parse(r.save()) as { state: GameState };
    for (const sl of Object.values(j.state.slices)) {
      delete (sl as Partial<GameState>).equipment;
      delete (sl as Partial<GameState>).equipQ;
    }
    const before = ledger(j.state);
    const r2 = new RoomSim({ seed: 3, save: JSON.stringify(j) });
    r2.join('dad', { profile: 'adult', char: 'hero' });
    r2.join('kid', { profile: 'child', char: 'hero' });
    const s2 = r2.game.state;
    expect(ledgerDiff(before, ledger(s2))).toEqual([]);
    expect(worn(s2, top).equipQ?.feet?.uid).toBe(b.uid);
    const other = top === 'dad' ? 'kid' : 'dad';
    expect(worn(s2, other).equipment).toEqual({});
    r2.command(other, { type: 'equip', itemId: 'trail_boots' }); // nothing to equip, nothing breaks
    r2.advance(0.5);
    expect(checkInvariants(s2)).toEqual([]);
  });

  it('sliceWorn is idempotent and never empties the top-level set', () => {
    const r = room();
    const s = r.game.state;
    s.equipment.feet = 'trail_boots' as never;
    sliceWorn(s);
    sliceWorn(s);
    expect(s.equipment.feet).toBe('trail_boots');
    for (const sl of Object.values(s.slices)) expect((sl as unknown as GameState).equipment).not.toBe(s.equipment);
  });
});

describe('I2: parcel postage is conserved', () => {
  it('sending a parcel moves POSTAGE to the village treasury', () => {
    const r = room();
    const s = r.game.state;
    const v = s.villages[0]!;
    const me = s.activeId;
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.inventory.push({ id: 'wood', qty: 5 } as InvStack);
    s.coins = 10;
    const a = ledger(s);
    const v0 = v.stock.coins;
    r.command(me, { type: 'parcelSend', villageId: v.id, to: me === 'dad' ? 'kid' : 'dad', item: 'wood', qty: 5, txId: 'p1' });
    expect(s.market.parcels.length).toBe(1);
    expect(v.stock.coins - v0).toBe(POSTAGE);
    expect(ledgerDiff(a, ledger(s))).toEqual([]);
  });
});

describe('I2: the checker sees what it must', () => {
  it('reports a duplicated uid, out-of-range durability, a bad stack and negative coins', () => {
    const r = room();
    const s = r.game.state;
    s.inventory.push({ id: 'axe', qty: 1 } as InvStack);
    r.advance(1.2);
    const axe = s.inventory.find((x) => x.id === 'axe' && x.uid)!;
    expect(checkInvariants(s)).toEqual([]);
    inv(s, s.activeId === 'dad' ? 'kid' : 'dad').push({ ...axe });
    s.inventory.push({ id: 'pick', qty: 1, uid: 'zz', g: 0, dur: 99999 } as InvStack, { id: 'wood', qty: 0 } as InvStack);
    s.coins = -1;
    const kinds = checkInvariants(s).map((x) => x.kind).sort();
    expect(kinds).toEqual(['bad_coins', 'bad_dur', 'bad_qty', 'dup_uid']);
  });
});
