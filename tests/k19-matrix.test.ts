// COMBAT K19: the boss encounter matrix after the rematch twists (tests/k19-matrix.ts, docs/combat/K19-MATRIX.md).
import { describe, it, expect } from 'vitest';
import { k19Matrix, winsFor, bandMul, PARTY, MEETINGS } from './k19-matrix.ts';
import { SPAWNABLE_BOSSES } from './b1-balance-sim.ts';
import { twistFor, TWISTS } from '../shared/combat/rematch-twist.ts';

const cells = k19Matrix();

describe('K19 encounter matrix (boss × mode × party 1/2/4 × first + 3 twists)', () => {
  it('covers every spawnable boss in every cell', () => {
    expect(cells).toHaveLength(SPAWNABLE_BOSSES.length * 2 * PARTY.length * MEETINGS.length);
  });

  it('every cell is green (bands in tests/k19-matrix.ts)', () => {
    const bad = cells.filter((c) => c.grade !== 'green').map((c) => `${c.id} ${c.mode} ×${c.party} ${c.meeting}: ${c.why.join('; ')}`);
    expect(bad).toEqual([]);
  });

  it('Family never loses health, items or a knock-out, with any twist and any party', () => {
    for (const c of cells.filter((x) => x.mode === 'family')) {
      expect(c.r.finished, `${c.id} ×${c.party} ${c.meeting}`).toBe(true);
      expect(c.r.hpLost + c.r.itemsLost + c.r.knockouts, `${c.id} ×${c.party} ${c.meeting}`).toBe(0);
    }
  });

  it('a twist row uses the win number that really brings that twist, and the band grows with the rematch bar', () => {
    for (const id of SPAWNABLE_BOSSES) for (const tw of TWISTS) expect(twistFor(id, winsFor(id, tw))).toBe(tw);
    expect([0, 1, 2, 3, 9].map(bandMul)).toEqual([1, 1.15, 1.3, 1.45, 1.45]);
  });
});
