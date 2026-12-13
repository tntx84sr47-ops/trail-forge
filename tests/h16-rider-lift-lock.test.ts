/**
 * H16: riderLift 1.90 lock — 1.72/1.78 clipped; 1.92+ trades withers air.
 */
import { describe, it, expect } from 'vitest';
import { RIDER_LIFT } from '../client/src/actors/fauna.ts';
import { readFileSync } from 'node:fs';

describe('H16 riderLift lock', () => {
  it('exports RIDER_LIFT = 1.90', () => {
    expect(RIDER_LIFT).toBe(1.90);
  });
  it('riderLift formula uses RIDER_LIFT', () => {
    const src = readFileSync('client/src/actors/fauna.ts', 'utf8');
    expect(src).toMatch(/RIDER_LIFT \* m\.scale\.y/);
    expect(src).not.toMatch(/return Math\.max\(0, 1\.90 \* m\.scale\.y/);
  });
});
