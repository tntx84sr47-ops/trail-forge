/**
 * G462: water hit presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G462 hit-water presence gain', () => {
  it('keeps hit-water in the bank', () => {
    expect(SOUNDS['hit-water']).toBeTruthy();
  });

  it('raises water hit to grass hit tier', () => {
    expect(soundGain('hit-water')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('hit-water')).toBe(soundGain('hit-grass'));
  });
});
