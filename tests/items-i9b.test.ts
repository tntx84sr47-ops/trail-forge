/**
 * ITEMS I9b: graded crop stacks (Good / Excellent vegetables) can be stored in a crate, the family store and sent by parcel
 * with `g` on the command; the grade travels whole, never merges with another grade or with plain rows; a wrong grade,
 * a replayed tx or a full crate move nothing; the ledger counts graded stacks per grade; save / load keeps them.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { checkInvariants, ledger } from '../shared/invariants.ts';
import { gradedTotal } from '../shared/inventory.ts';
import { CONTAINER_SLOTS } from '../shared/container.ts';
import type { GameState, InvStack } from '../shared/types.ts';

const V = 'vegetables';
function room() {
  const r = new RoomSim({ seed: 3 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  r.place('kid', v.center.x + 1, v.center.z);
  s.builds.push({ uid: 'c', id: 'crate', mat: 'wood', x: v.center.x + 1.5, y: 0, z: v.center.z + 1, rot: 0, hp: 100, owner: 'dad', access: 'family' } as never);
  bag(s, 'dad').push({ id: V, qty: 5, g: 2 } as InvStack, { id: V, qty: 3, g: 1 } as InvStack, { id: V, qty: 2 } as InvStack);
  for (const id of ['dad', 'kid']) (id === s.activeId ? s : (s.slices[id] as unknown as GameState)).coins = 50;
  return { r, s, v };
}
const bag = (s: GameState, id: string) => (id === s.activeId ? s.inventory : s.slices[id]!.inventory);
const vegs = (rows: readonly InvStack[]) => rows.filter((x) => x.id === V).map((x) => [x.g ?? null, x.qty]);
const crate = (s: GameState) => s.builds.find((b) => b.uid === 'c')!.store?.slots ?? [];

describe('I9b graded crop stacks move with their grade', () => {
  it('crate: put and take by grade; grades never merge with each other or with plain vegetables', () => {
    const { r, s } = room();
    const l0 = JSON.stringify(ledger(s));
    expect(r.command('dad', { type: 'containerPut', uid: 'c', item: V, qty: 3, g: 2, txId: 'a' } as never).ok).toBe(true);
    expect(r.command('dad', { type: 'containerPut', uid: 'c', item: V, qty: 2, g: 1, txId: 'b' } as never).ok).toBe(true);
    expect(r.command('dad', { type: 'containerPut', uid: 'c', item: V, qty: 1, txId: 'p' } as never).ok).toBe(true); // plain
    expect(vegs(crate(s))).toEqual([[2, 3], [1, 2], [null, 1]]);
    expect(vegs(bag(s, 'dad'))).toEqual([[2, 2], [1, 1], [null, 1]]);
    expect(r.command('kid', { type: 'containerTake', uid: 'c', item: V, qty: 2, g: 2, txId: 'c' } as never).ok).toBe(true);
    expect(gradedTotal(bag(s, 'kid'), V, 2)).toBe(2);
    expect(JSON.stringify(ledger(s))).toBe(l0); // pure move, per grade
    expect(checkInvariants(s)).toEqual([]);
  });
  it('family store and parcel keep the grade; claim brings back the same grade', () => {
    const { r, s, v } = room();
    const l0 = JSON.stringify(ledger(s));
    expect(r.command('dad', { type: 'familyPut', item: V, qty: 4, g: 2, txId: 'f1' } as never).ok).toBe(true);
    expect(vegs((s.market.family as { graded?: InvStack[] }).graded ?? [])).toEqual([[2, 4]]);
    expect(r.command('kid', { type: 'familyTake', item: V, qty: 4, g: 2, txId: 'f2' } as never).ok).toBe(true);
    expect((s.market.family as { graded?: InvStack[] }).graded).toBeUndefined();
    expect(vegs(bag(s, 'kid'))).toEqual([[2, 4]]);
    expect(r.command('dad', { type: 'parcelSend', villageId: v.id, to: 'kid', item: V, qty: 3, g: 1, txId: 'p1' } as never).ok).toBe(true);
    const p = s.market.parcels[0]!;
    expect(p.row).toEqual({ id: V, qty: 3, g: 1 });
    expect(r.command('kid', { type: 'parcelClaim', id: p.id, txId: 'p2' } as never).ok).toBe(true);
    expect(vegs(bag(s, 'kid'))).toEqual([[2, 4], [1, 3]]);
    const d = JSON.parse(JSON.stringify(ledger(s)));
    const e = JSON.parse(l0);
    expect(d.units).toEqual(e.units); // only the postage coin moved (to the village)
    expect(d.coins).toBe(e.coins);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('refusals move nothing: a grade you do not have, too many, a replayed tx, a full crate', () => {
    const { r, s } = room();
    const snap = () => JSON.stringify([bag(s, 'dad'), crate(s), s.market.family, s.market.parcels]);
    const s0 = snap();
    r.command('dad', { type: 'containerPut', uid: 'c', item: V, qty: 1, g: 0, txId: 'x1' } as never); // no Standard-graded row
    r.command('dad', { type: 'containerPut', uid: 'c', item: V, qty: 9, g: 2, txId: 'x2' } as never);
    r.command('dad', { type: 'familyPut', item: V, qty: 1, g: 7, txId: 'x3' } as never);
    r.command('dad', { type: 'familyTake', item: V, qty: 1, g: 2, txId: 'x4' } as never);
    expect(snap()).toBe(s0);
    expect(r.command('dad', { type: 'containerPut', uid: 'c', item: V, qty: 1, g: 2, txId: 'ok' } as never).ok).toBe(true);
    const s1 = snap();
    r.command('dad', { type: 'containerPut', uid: 'c', item: V, qty: 1, g: 2, txId: 'ok' } as never); // replay
    expect(snap()).toBe(s1);
    const slots = s.builds.find((b) => b.uid === 'c')!.store!.slots;
    while (slots.length < CONTAINER_SLOTS) slots.push({ id: 'stone', qty: 1, g: 0, dur: 1 } as InvStack);
    const s2 = snap();
    r.command('dad', { type: 'containerPut', uid: 'c', item: V, qty: 1, g: 1, txId: 'full' } as never); // no slot for a new grade
    expect(snap()).toBe(s2);
  });
  it('the ledger counts graded stacks per grade (a lost grade is caught); the family store survives save / load', () => {
    const { r, s } = room();
    const a = ledger(s);
    expect(a.units[`${V}#2`]).toBe(5);
    expect(a.units[`${V}#1`]).toBe(3);
    expect(a.units[V]).toBe(2);
    r.command('dad', { type: 'familyPut', item: V, qty: 2, g: 1, txId: 's1' } as never);
    const r2 = new RoomSim({ seed: 3, save: r.save() });
    expect(vegs((r2.game.state.market.family as { graded?: InvStack[] }).graded ?? [])).toEqual([[1, 2]]);
    expect(checkInvariants(r2.game.state)).toEqual([]);
  });
});
