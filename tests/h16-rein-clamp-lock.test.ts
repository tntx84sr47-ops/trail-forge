/**
 * H16: rein clamp / withers target locks.
 */
import { describe, it, expect } from 'vitest';
import { REIN_CLAMP_M, REIN_COLOR, REIN_RADIUS, REIN_WITHERS_Y, REIN_WITHERS_FWD } from '../client/src/render/world2/horse-rope.ts';

describe('H16 rein locks', () => {
  it('holds clamp 0.40 and withers 1.78 / fwd 0.41', () => {
    expect(REIN_CLAMP_M).toBe(0.40);
    expect(REIN_WITHERS_Y).toBe(1.78);
    expect(REIN_WITHERS_FWD).toBe(0.41);
    expect(REIN_RADIUS).toBe(0.055);
    expect(REIN_COLOR).toBe(0x5c3a1e);
  });
});
