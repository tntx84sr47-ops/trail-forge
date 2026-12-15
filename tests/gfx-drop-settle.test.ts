import { describe, expect, it } from 'vitest';
import { plainRingFade, RING_FAR, RING_NEAR, shadowRadius, TIP_FROM, TIP_TIME, tipTilt } from '../client/src/world/drop-settle-model.ts';

describe('GFX-20 items settle on the ground naturally (model)', () => {
  it('a common pile\'s ring is full near the player, fades smoothly, and is gone far away', () => {
    expect(plainRingFade(0)).toBe(1);
    expect(plainRingFade(RING_NEAR)).toBe(1);
    expect(plainRingFade(RING_FAR)).toBe(0);
    expect(plainRingFade(30)).toBe(0);
    const mid = plainRingFade((RING_NEAR + RING_FAR) / 2);
    expect(mid).toBeCloseTo(0.5, 5);
    for (let d = RING_NEAR; d < RING_FAR; d += 0.25) expect(plainRingFade(d + 0.25)).toBeLessThanOrEqual(plainRingFade(d));
    expect(plainRingFade(NaN)).toBe(1); // unknown distance: keep it findable
  });

  it('an item lands tilted, falls faster and faster, rebounds once a little, then lies flat', () => {
    expect(tipTilt(-1)).toBe(TIP_FROM); // in the air
    expect(tipTilt(0)).toBe(TIP_FROM);
    const a = TIP_FROM - tipTilt(0.05), b = tipTilt(0.1) - tipTilt(0.15);
    expect(b).toBeGreaterThan(a); // accelerating
    expect(tipTilt(TIP_TIME * 0.7)).toBeCloseTo(0, 5);
    const bounce = tipTilt(TIP_TIME * 0.85);
    expect(bounce).toBeGreaterThan(0);
    expect(bounce).toBeLessThan(TIP_FROM * 0.2);
    expect(tipTilt(TIP_TIME)).toBe(0);
    expect(tipTilt(170)).toBe(0);
  });

  it('the contact shadow follows the footprint, within sane bounds', () => {
    expect(shadowRadius(0.8)).toBeCloseTo(0.44, 5);
    expect(shadowRadius(0.05)).toBe(0.16);
    expect(shadowRadius(3)).toBe(0.55);
  });
});
