/**
 * G461: soft grass hit presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G461 hit-grass presence gain', () => {
  it('keeps hit-grass in the bank', () => {
    expect(SOUNDS['hit-grass']).toBeTruthy();
  });

  it('raises grass hit above wood hit tier', () => {
    expect(soundGain('hit-grass')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('hit-grass')).toBeGreaterThan(soundGain('hit-wood'));
  });
});
