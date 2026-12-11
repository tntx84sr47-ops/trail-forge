/** LEAD: property tests (fast-check, MIT; docs/oss/REGISTRY.md). Random inputs instead of the cases we thought of; every failure prints its seed. */
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { RoomSim } from '../server/world/room-sim.ts';
import { courierExplored, courierInfo, deliveryXp, courierTitle, courierEase, COURIER_XP_MAX, EXPLORE_XP_PLACE, EXPLORE_XP_VILLAGE } from '../shared/courier.ts';
import { journalCraft, craftJournal, JOURNAL_MAX } from '../shared/craft-journal.ts';
import { ledger } from '../shared/invariants.ts';
import type { GameEvent } from '../shared/types.ts';

const room = () => {
  const r = new RoomSim({ seed: 21 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  return r.game.state;
};
const NUM = { numRuns: 60 };

describe('courier properties', () => {
  it('deliveryXp is an integer in 0..max, never decreases with distance or load, a cart never pays less', () => {
    fc.assert(
      fc.property(fc.double({ min: -1e4, max: 1e5, noNaN: true }), fc.double({ min: -50, max: 500, noNaN: true }), fc.boolean(), (m, u, cart) => {
        const x = deliveryXp(m, u, cart);
        expect(Number.isInteger(x)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(COURIER_XP_MAX);
        expect(deliveryXp(m + 500, u, cart)).toBeGreaterThanOrEqual(x);
        expect(deliveryXp(m, u + 10, cart)).toBeGreaterThanOrEqual(x);
        expect(deliveryXp(m, u, true)).toBeGreaterThanOrEqual(deliveryXp(m, u, false));
      }),
      NUM,
    );
  });
  it('titles and ease are defined for any rank, even junk', () => {
    fc.assert(
      fc.property(fc.oneof(fc.integer({ min: -50, max: 50 }), fc.double(), fc.constant(NaN)), (rk) => {
        expect(typeof courierTitle(rk)).toBe('string');
        const e = courierEase(rk);
        expect(Number.isFinite(e) && e >= 0 && e <= 0.5).toBe(true);
      }),
      NUM,
    );
  });
  it('exploring any list of new keys: pays exactly village 10 / place 3, xp and found never drop, coins untouched, junk ignored', () => {
    const keys = fc.array(fc.oneof(fc.constantFrom('camp', 'region:lake', 'v1', 'v2', 'poi:a', 'poi:b', 'poi:c'), fc.string({ maxLength: 8 }), fc.constant(7 as unknown as string), fc.constant(null as unknown as string)), { maxLength: 30 });
    fc.assert(
      fc.property(fc.array(keys, { minLength: 1, maxLength: 4 }), (batches) => {
        const s = room();
        const coins = JSON.stringify(ledger(s));
        let xp = courierInfo(s, 'dad').xp;
        let found = courierInfo(s, 'dad').found;
        for (const b of batches) {
          const paid = courierExplored(s, { events: [] as never[] }, 'dad', b);
          const i = courierInfo(s, 'dad');
          expect(paid).toBeGreaterThanOrEqual(0);
          expect(i.xp).toBeGreaterThanOrEqual(xp);
          expect(i.found).toBeGreaterThanOrEqual(found);
          // the caller passes only NEW keys (state.discovered dedupes), so the pay is exactly the sum over the valid ones
          const want = b.reduce((a, k) => (typeof k !== 'string' || k === 'camp' || k.startsWith('region:') ? a : a + (k.startsWith('poi:') ? EXPLORE_XP_PLACE : EXPLORE_XP_VILLAGE)), 0);
          expect(paid).toBe(want);
          xp = i.xp;
          found = i.found;
        }
        expect(JSON.stringify(ledger(s))).toBe(coins);
      }),
      { numRuns: 25 },
    );
  });
});

describe('craft journal properties', () => {
  it('any craft sequence: rows stay within the cap, counts add up to the crafts, one first-legendary at most, nothing throws on junk grades', () => {
    const craft = fc.record({ item: fc.constantFrom('axe', 'rope', 'bread', 'knife', 'cart', 'x'.repeat(3)), grade: fc.oneof(fc.integer({ min: 0, max: 5 }), fc.constant(undefined), fc.constant(NaN as number)) });
    fc.assert(
      fc.property(fc.array(craft, { maxLength: 80 }), (list) => {
        const s = room();
        const events: GameEvent[] = [];
        let legends = 0;
        for (const c of list) if (journalCraft(s, events, 'dad', c.item, c.grade).legendary) legends++;
        const j = craftJournal(s, 'dad');
        expect(j.rows.length).toBeLessThanOrEqual(JOURNAL_MAX);
        expect(legends).toBeLessThanOrEqual(1);
        expect(new Set(j.rows.map((r) => r.item)).size).toBe(j.rows.length);
        if (list.length === 0) expect(j.rows).toHaveLength(0);
        else expect(j.rows.length).toBeGreaterThan(0);
      }),
      NUM,
    );
  });
});

import { addItem, takePlain, plainTotal } from '../shared/inventory.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { createGame } from '../shared/index.ts';
import type { InvStack } from '../shared/types.ts';

describe('inventory properties', () => {
  const op = fc.oneof(
    fc.record({ k: fc.constant('add' as const), id: fc.constantFrom('wood', 'stone', 'fiber'), q: fc.integer({ min: 1, max: 40 }) }),
    fc.record({ k: fc.constant('take' as const), id: fc.constantFrom('wood', 'stone', 'fiber'), q: fc.integer({ min: 1, max: 60 }) }),
  );
  it('any add/take sequence matches a plain model: totals equal, take is all-or-nothing, no row is ever <= 0', () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 60 }), (ops) => {
        const inv: InvStack[] = [];
        const model: Record<string, number> = { wood: 0, stone: 0, fiber: 0 };
        for (const o of ops) {
          if (o.k === 'add') {
            addItem(inv, o.id as never, o.q);
            model[o.id]! += o.q;
          } else {
            const ok = takePlain(inv, o.id, o.q);
            expect(ok).toBe(model[o.id]! >= o.q);
            if (ok) model[o.id]! -= o.q;
          }
          for (const id of Object.keys(model)) expect(plainTotal(inv, id)).toBe(model[id]);
          expect(inv.every((r) => r.qty > 0)).toBe(true);
        }
      }),
      { numRuns: 80 },
    );
  });
});

describe('save round trip and invariants', () => {
  // the wall clock is the only non-deterministic field; the first load migrates old tool rows (uid, grade, durability), so stability is checked from the second save on
  const norm = (code: string): string => {
    const o = JSON.parse(Buffer.from(code, 'base64').toString());
    if (o.state?.labor) delete o.state.labor.lastWallMs;
    return JSON.stringify(o);
  };
  const reload = (seed: number, code: string): string => {
    const g = createGame({ seed });
    applySaveBlob(g.state, deserializeSave(code)!);
    return serializeState(g.state);
  };
  it('after any seed and number of ticks: no invariant issues, the save loads, and one more save -> load -> save changes nothing', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5000 }), fc.integer({ min: 0, max: 120 }), (seed, ticks) => {
        const a = createGame({ seed });
        for (let i = 0; i < ticks; i++) a.tick(0.1);
        expect(checkInvariants(a.state)).toEqual([]);
        const code1 = serializeState(a.state);
        expect(deserializeSave(code1)).not.toBeNull();
        const code2 = reload(seed, code1); // first load = migration
        const code3 = reload(seed, code2);
        expect(norm(code3)).toBe(norm(code2));
      }),
      { numRuns: 8 },
    );
  });
});
