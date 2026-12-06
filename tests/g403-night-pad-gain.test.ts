/**
 * G403: night pad presence above day floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G403 music-pad-night presence gain', () => {
  it('keeps night pad in the bank', () => {
    expect(SOUNDS['music-pad-night']).toBeTruthy();
  });

  it('raises night above day pad floor', () => {
    expect(soundGain('music-pad-night')).toBeGreaterThanOrEqual(0.56);
    expect(soundGain('music-pad-night')).toBe(soundGain('music-pad-warm'));
    expect(soundGain('music-pad-night')).toBeGreaterThan(soundGain('music-pad-day'));
  });
});
