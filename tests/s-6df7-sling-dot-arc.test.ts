// S-6df79c1: the sling (no aim ring) gets the calm arc around the centre dot, like the lasso (client/src/combat/aim-calm.ts).
// The DOM wiring is checked in the real client: tests/e2e/s-6df7-sling-dot-arc.spec.ts.
import { describe, it, expect } from 'vitest';
import { dotCalm } from '../client/src/combat/aim-calm.ts';

describe('S-6df79c1 dot arc for the sling', () => {
  it('lasso catch first; else the aim calm only when no ring is drawn', () => {
    expect(dotCalm(0.4, false, 0.9)).toBe(0.4);
    expect(dotCalm(0.4, true, 0.9)).toBe(0.4);
    expect(dotCalm(0, true, 0.6)).toBe(0.6); // sling: ring hidden, aim target calming
    expect(dotCalm(0, false, 0.6)).toBe(0); // blowpipe / net: the ring carries the arc
    expect(dotCalm(0, true, 0)).toBe(0);
  });
});
