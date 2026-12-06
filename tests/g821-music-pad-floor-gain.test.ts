/**
 * G821: generic music-pad floor raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G821 music-pad floor presence gain', () => {
  it('keeps day pad above the raised floor', () => {
    expect(SOUNDS['music-pad-day']).toBeTruthy();
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('music-pad-warm')).toBeGreaterThan(soundGain('music-pad-day'));
  });
});
