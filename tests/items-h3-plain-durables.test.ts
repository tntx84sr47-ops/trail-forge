/**
 * ITEMS I-H3: no path leaves a durable item (tool / gear / saddle) in a bag as a plain unit without condition for longer
 * than one second of play. Audit result: every data source (quests, drops, loot, shops, catalog goods) gives durable items
 * as instances already; the two transient sources are a room member's starting hammer and a plain stack (past one bag's
 * INSTANCE_CAP) moved into another bag. The per-second items tick (shared/repair.ts) turns both into instances for every
 * member. The 50-seed fuzzer checks `plainDurables` after its run; this file shows the check is not vacuous.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { plainDurables, ledger, ledgerDiff, checkInvariants } from '../shared/invariants.ts';
import { INSTANCE_CAP, itemMax } from '../shared/repair.ts';
import type { GameState, InvStack } from '../shared/types.ts';

const bag = (s: GameState, id: string): InvStack[] => (id === s.activeId ? s.inventory : s.slices[id]!.inventory!);
function room() {
  const r = new RoomSim({ seed: 42, worldV: 2 });
  expect(r.join('dad', { profile: 'adult', char: 'hero' })).toBe(true);
  expect(r.join('kid', { profile: 'child', char: 'hero' })).toBe(true);
  return r;
}

describe('I-H3: plain durable rows heal within a second, for every member', () => {
  it('a room member starts with a plain hammer (the check sees it); one second later it is a Standard instance', () => {
    const r = room();
    expect(plainDurables(r.game.state).length).toBeGreaterThan(0); // not vacuous
    r.advance(1.2);
    const s = r.game.state;
    expect(plainDurables(s)).toEqual([]);
    for (const id of ['dad', 'kid']) expect(bag(s, id).filter((x) => x.id === 'hammer')).toEqual([expect.objectContaining({ qty: 1, g: 0, dur: itemMax('hammer', 0) })]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it("a plain stack put into another member's bag becomes instances there; nothing lost", () => {
    const r = room();
    r.advance(1.2);
    const s = r.game.state;
    const L0 = ledger(s);
    // the kid's bag receives a plain stack (as from a bag past INSTANCE_CAP elsewhere)
    bag(s, 'kid').push({ id: 'hammer', qty: 3 } as InvStack);
    r.advance(1.2);
    expect(plainDurables(r.game.state)).toEqual([]);
    const kid = bag(r.game.state, 'kid').filter((x) => x.id === 'hammer');
    expect(kid).toHaveLength(4);
    expect(kid.every((x) => x.uid && x.dur === itemMax('hammer', 0))).toBe(true);
    expect(new Set(kid.map((x) => x.uid)).size).toBe(4);
    // the only ledger change is the 3 hammers we put in
    expect(ledgerDiff(L0, ledger(r.game.state), { allow: ['hammer', 'meat', 'hide', 'fiber', 'wood', 'stone'] })).toEqual([]);
  });

  it('past INSTANCE_CAP the rest stays one plain stack by design, and the check does not flag it', () => {
    const r = room();
    r.advance(1.2);
    const s = r.game.state;
    const b = bag(s, 'kid');
    for (let i = b.filter((x) => x.id === 'hammer').length; i < INSTANCE_CAP; i++) b.push({ id: 'hammer', qty: 1, g: 0, dur: itemMax('hammer', 0), uid: `k${i}` } as InvStack);
    b.push({ id: 'hammer', qty: 5 } as InvStack);
    r.advance(1.2);
    expect(plainDurables(r.game.state)).toEqual([]);
    expect(bag(r.game.state, 'kid').filter((x) => x.id === 'hammer' && !x.uid).reduce((a, x) => a + x.qty, 0)).toBe(5);
  });
});
