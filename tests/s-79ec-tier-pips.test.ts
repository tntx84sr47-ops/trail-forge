// S-79ec6c1: the rematch tier as pips in the boss meter ring (tierPips in client/src/combat/boss-encounter.ts).
import { describe, it, expect } from 'vitest';
import { tierPips } from '../client/src/combat/boss-encounter.ts';
import { REMATCH_MAX_TIER } from '../shared/combat/bosses.ts';

describe('S-79ec6c1 tier pips', () => {
  it('none for a first meeting, one per tier, capped at the shared max tier', () => {
    expect(tierPips(undefined)).toBe(0);
    expect(tierPips(0)).toBe(0);
    expect(tierPips(1)).toBe(1);
    expect(tierPips(2.7)).toBe(2);
    expect(tierPips(REMATCH_MAX_TIER)).toBe(REMATCH_MAX_TIER);
    expect(tierPips(9)).toBe(REMATCH_MAX_TIER);
    expect(tierPips(-1)).toBe(0);
  });
});
