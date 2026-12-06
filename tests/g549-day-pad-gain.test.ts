/**
 * G549: day pad presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G549 day pad presence gain', () => {
  it('keeps day pad in the bank', () => {
    expect(SOUNDS['music-pad-day']).toBeTruthy();
  });

  it('raises day pad under travel pads', () => {
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.58);
    expect(soundGain('music-pad-warm')).toBeGreaterThan(soundGain('music-pad-day'));
  });
});
