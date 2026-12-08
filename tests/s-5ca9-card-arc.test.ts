// S-5ca9817: the calm share drawn as a thin ring on the boss's top-line card (client/src/combat/boss-encounter.ts calmShare).
import { describe, it, expect } from 'vitest';
import { calmShare } from '../client/src/combat/boss-encounter.ts';

describe('S-5ca9817 calm ring share', () => {
  it('1 − bar / barMax, clamped; 0 for an untouched or broken bar', () => {
    expect(calmShare({ bar: 400, barMax: 1000 })).toBeCloseTo(0.6, 9);
    expect(calmShare({ bar: 1000, barMax: 1000 })).toBe(0);
    expect(calmShare({ bar: 0, barMax: 1000 })).toBe(1);
    expect(calmShare({ bar: 1200, barMax: 1000 })).toBe(0);
    expect(calmShare({ bar: 5, barMax: 0 })).toBe(0);
  });
});
