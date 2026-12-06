/**
 * ITEMS I-C7 — economy safety for Family worlds (scripts/soak-economy-core.ts, family scenarios). Short CI version of the
 * 2000 h run recorded in docs/economy/IC7-FAMILY-2000H.md: an absent family, a wasteful player (buys and dumps back), a
 * child who sells everything and buys nothing, a child who buys everything and sells nothing. Prices never hit 0 or
 * infinity, no stock goes negative, no invariant breaks, no counter trade mints or destroys goods or coins.
 */
import { describe, expect, it } from 'vitest';
import { FAMILY_SCENARIOS, soakEconomy } from '../scripts/soak-economy-core.ts';

describe('I-C7 Family economy safety (36 h each, CI)', () => {
  for (const scenario of FAMILY_SCENARIOS)
    it(`${scenario}: prices finite and > 0, no negative stock, nothing minted`, async () => {
      const r = await soakEconomy({ seed: 3, scenario, hours: 36 });
      expect(r.violations, r.firstViolation).toBe(0);
      expect(r.minted, r.firstMint).toBe(0);
      expect(r.arbitrage).toBe(0);
      for (const [k, x] of Object.entries(r.priceRange)) {
        expect(x.min, k).toBeGreaterThan(0);
        expect(Number.isFinite(x.max), k).toBe(true);
      }
      expect(Object.keys(r.priceRange).length).toBeGreaterThanOrEqual(7);
    }, 120_000);
});
