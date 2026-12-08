// S-37225f5: the aim arc brightens when the throw is ready (client/src/combat/aim-full.ts).
import { describe, it, expect } from 'vitest';
import { fullDraw } from '../client/src/combat/aim-full.ts';

const S = { spinning: false, p: 0, perfect: false, drawing: false, d: 0 };

describe('S-37225f5 full draw', () => {
  it('sling: full spin or the perfect window; bow: full draw; otherwise not', () => {
    expect(fullDraw(S)).toBe(false);
    expect(fullDraw({ ...S, spinning: true, p: 0.6 })).toBe(false);
    expect(fullDraw({ ...S, spinning: true, p: 1 })).toBe(true);
    expect(fullDraw({ ...S, spinning: true, p: 0.8, perfect: true })).toBe(true);
    expect(fullDraw({ ...S, drawing: true, d: 0.7 })).toBe(false);
    expect(fullDraw({ ...S, drawing: true, d: 1 })).toBe(true);
    expect(fullDraw({ ...S, p: 1, perfect: true })).toBe(false); // not spinning: stale numbers do not count
  });
});
