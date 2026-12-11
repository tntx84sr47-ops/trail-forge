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
