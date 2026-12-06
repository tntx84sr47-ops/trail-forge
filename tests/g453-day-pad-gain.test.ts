/**
 * G453: day pad presence above generic pad floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G453 music-pad-day presence gain', () => {
  it('keeps day pad in the bank', () => {
    expect(SOUNDS['music-pad-day']).toBeTruthy();
  });

  it('raises day above generic pad floor but below warm/night', () => {
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.55);
    expect(soundGain('music-pad-day')).toBeLessThan(soundGain('music-pad-warm'));
    expect(soundGain('music-pad-day')).toBeLessThan(soundGain('music-pad-night'));
  });
});
