/**
 * ITEMS I7b: the grade premium on resale is pinned. Short soaks of the same gathering mix sold raw (mixed), crafted at real odds
 * (crafter) and crafted all-Legendary (master, an upper bound): crafting pays a little, top mastery about 1.5 ×, never a loop.
 */
import { describe, expect, it } from 'vitest';
import { soakEconomy } from '../scripts/soak-economy-core.ts';
import { GRADE_VALUE } from '../shared/resale.ts';

describe('I7b graded resale in the economy', () => {
  it('tuned grade values are pinned', () => {
    expect([...GRADE_VALUE]).toEqual([1, 1.2, 1.45, 1.75, 2.2]);
  });

  it('6 h: crafter ≥ mixed, master ≤ 1.6 × mixed, everything sold, no invariant violation', async () => {
    const run = (scenario: 'mixed' | 'crafter' | 'master') => soakEconomy({ seed: 7, scenario, hours: 6, yieldEvery: 2000 });
    const [mixed, crafter, master] = [await run('mixed'), await run('crafter'), await run('master')];
    for (const r of [mixed, crafter, master]) expect(r.violations, r.scenario).toBe(0);
    expect(crafter.graded.crafted).toBeGreaterThan(20);
    expect(crafter.graded.sold).toBe(crafter.graded.crafted);
    expect(crafter.noviceIncome).toBeGreaterThanOrEqual(mixed.noviceIncome);
    expect(master.noviceIncome / mixed.noviceIncome).toBeLessThanOrEqual(1.6);
    expect(master.noviceIncome).toBeGreaterThan(crafter.noviceIncome);
  }, 60_000);
});
