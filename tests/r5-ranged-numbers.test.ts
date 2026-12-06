// COMBAT RANGED-1 R5 — measured hit rates per mastery in the real game (tests/r5-ranged-numbers.ts), pinned as
// relations (docs/combat/RANGED-1.md §10 has the table).
import { describe, it, expect } from 'vitest';
import { r5Table, type HitRate } from './r5-ranged-numbers.ts';

const rows = r5Table(30);
const pick = (tool: string, how: string, dist: number, m: number, moving: boolean) =>
  rows.find((r) => r.tool === tool && r.how === how && r.dist === dist && r.m === m && r.moving === moving) as HitRate;
const MS = [0, 0.375, 0.75];

describe('RANGED-1 R5 measured hit rates', () => {
  it('prints the table', () => {
    for (const r of rows) console.log(`${r.tool} ${r.how} ${r.dist} m  m=${r.m} ${r.moving ? 'moving' : 'still '}  ${r.hits}/${r.shots}  cone ${r.meanSpread}°`);
    expect(rows).toHaveLength(30);
  });

  it('high mastery hits clearly more: ≥ 1.5× the hits of mastery 0 at long range (sling 25 m, bow 35 m at full draw)', () => {
    for (const mv of [false, true]) {
      expect(pick('sling', 'spin', 25, 0.75, mv).hits).toBeGreaterThanOrEqual(1.5 * pick('sling', 'spin', 25, 0, mv).hits);
      expect(pick('bow', 'quick', 35, 0.75, mv).hits).toBeGreaterThanOrEqual(1.5 * pick('bow', 'quick', 35, 0, mv).hits);
    }
  });

  it('the cone narrows with mastery, and hits never drop as mastery grows (standing)', () => {
    for (const [tool, how, dist] of [['sling', 'spin', 25], ['bow', 'quick', 35], ['bow', 'steady', 35]] as const) {
      for (let i = 1; i < MS.length; i++) {
        expect(pick(tool, how, dist, MS[i]!, false).meanSpread).toBeLessThan(pick(tool, how, dist, MS[i - 1]!, false).meanSpread);
        expect(pick(tool, how, dist, MS[i]!, false).hits).toBeGreaterThanOrEqual(pick(tool, how, dist, MS[i - 1]!, false).hits);
      }
    }
  });

  it('moving costs accuracy but never blocks: a wider cone, fewer or equal hits, and still some hits at mastery 0', () => {
    for (const r of rows.filter((x) => x.moving)) {
      const still = pick(r.tool, r.how, r.dist, r.m, false);
      expect(r.meanSpread).toBeGreaterThan(still.meanSpread);
      expect(r.hits).toBeLessThanOrEqual(still.hits);
      expect(r.hits).toBeGreaterThan(0);
    }
  });

  it('holding the bow steady beats a quick loose at 35 m', () => {
    for (const m of MS) for (const mv of [false, true]) expect(pick('bow', 'steady', 35, m, mv).hits).toBeGreaterThanOrEqual(pick('bow', 'quick', 35, m, mv).hits);
  });
});
