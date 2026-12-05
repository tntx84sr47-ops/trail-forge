import { describe, it, expect } from 'vitest';
import { soakEarthworks } from '../scripts/soak-earthworks-core.ts';

describe('WE10b earthworks soak (short; full run: scripts/soak-earthworks.mjs)', () => {
  it('two seeds: players never moved, nav never stale, ground outside changed tiles untouched, deterministic', () => {
    for (const seed of [7, 4242]) {
      const r = soakEarthworks({ seed, seconds: 900, every: 15 });
      expect(r.violations, JSON.stringify(r.examples)).toEqual({});
      expect(r.commits).toBeGreaterThan(10);
      expect(soakEarthworks({ seed, seconds: 900, every: 15 }).hash).toBe(r.hash);
    }
  }, 120_000);
});
