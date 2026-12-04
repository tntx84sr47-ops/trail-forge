/**
 * ITEMS I3 (Grok G29 finding): a huge plain stack of a durable item (9999 axes) must not turn into 9999 unique rows on the next
 * tick. At most INSTANCE_CAP instances per item id; the rest stays one plain stack (full, Standard) and is drawn from as
 * instances are used up. Nothing is lost: a plain row that knew its condition with qty > 1 used to keep only one unit.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { INSTANCE_CAP, migrateItems } from '../shared/repair.ts';
import type { InvStack } from '../shared/types.ts';

/** Every unit of an item in the bag (plain qty + one per instance). */
const units = (inv: InvStack[], id: string) => inv.filter((x) => x.id === id).reduce((a, x) => a + (x.uid !== undefined ? 1 : x.qty), 0);
const tick = (r: RoomSim, sec = 2) => {
  for (let i = 0; i < sec * 20; i++) r.advance(0.05);
};

describe('I3 durable stacks stay small', () => {
  it('9999-unit durable stacks stay a handful of rows after ticks; every unit kept', () => {
    const r = new RoomSim({ seed: 3 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    const s = r.game.state;
    s.inventory = [{ id: 'axe', qty: 9999 }, { id: 'pick', qty: 9999 }, { id: 'axe', qty: 5 }, { id: 'wood', qty: 9999 }] as InvStack[];
    const L0 = ledger(s);
    tick(r);
    expect(s.inventory.length).toBeLessThanOrEqual(2 * (INSTANCE_CAP + 1) + 1);
    expect(s.inventory.filter((x) => x.id === 'axe' && x.uid !== undefined).length).toBe(INSTANCE_CAP);
    expect(s.inventory.filter((x) => x.id === 'axe' && x.uid === undefined).length).toBe(1);
    expect(units(s.inventory, 'axe')).toBe(10004);
    expect(ledgerDiff(L0, ledger(s)).filter((d) => /^(axe|pick|uid) /.test(d))).toEqual([]); // the world itself uses wood / coins over time
    expect(checkInvariants(s)).toEqual([]);
    // stable: more ticks change nothing
    const snap = JSON.stringify(s.inventory);
    tick(r, 3);
    expect(JSON.stringify(s.inventory)).toBe(snap);
  });

  it('instances used up are refilled from the plain stack', () => {
    const r = new RoomSim({ seed: 3 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    const s = r.game.state;
    s.inventory = [{ id: 'axe', qty: 100 }] as InvStack[];
    tick(r);
    const gone = s.inventory.filter((x) => x.uid !== undefined).slice(0, 10).map((x) => x.uid);
    s.inventory = s.inventory.filter((x) => !gone.includes(x.uid));
    tick(r);
    expect(s.inventory.filter((x) => x.uid !== undefined).length).toBe(INSTANCE_CAP);
    expect(units(s.inventory, 'axe')).toBe(90);
  });

  it('a plain row with a known condition and qty > 1 keeps all units (one keeps its wear, the rest full)', () => {
    const r = new RoomSim({ seed: 3 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    const s = r.game.state;
    s.inventory = [{ id: 'axe', qty: 5, dur: 3 }] as InvStack[];
    migrateItems(s);
    expect(units(s.inventory, 'axe')).toBe(5);
    expect(s.inventory.filter((x) => x.uid !== undefined && x.dur === 3).length).toBe(1);
    expect(checkInvariants(s)).toEqual([]);
  });
});
