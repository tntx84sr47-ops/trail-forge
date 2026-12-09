import { describe, expect, it } from 'vitest';
import { SPLASH, splashRate } from '../shared/world/splash.ts';

/** W73 (S-78e6a68): drops only for a run through ankle- to knee-deep water. */
describe('W73 splash drops', () => {
  it('a run in the shallows splashes; standing, walking, dry, deep, swimming, riding and teleports do not', () => {
    expect(splashRate({}, 0.3, 3)).toBeGreaterThan(0);
    expect(splashRate({}, 0.3, 3)).toBe(SPLASH.perMetre * 3);
    expect(splashRate({}, 0.3, 100)).toBe(0); // teleport
    expect(splashRate({}, 0.3, 6)).toBeLessThanOrEqual(SPLASH.maxRate);
    expect(splashRate({}, 0.3, 0)).toBe(0);
    expect(splashRate({}, 0.3, 1)).toBe(0); // a walk
    expect(splashRate({}, 0, 3)).toBe(0);
    expect(splashRate({}, 1.2, 3)).toBe(0);
    expect(splashRate({ swimming: true }, 0.3, 3)).toBe(0);
    expect(splashRate({ mounted: true }, 0.3, 3)).toBe(0);
  });
});
