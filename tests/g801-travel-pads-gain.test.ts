/**
 * G801: travel pads warm/day presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G801 travel pads presence gain', () => {
  it('keeps travel pads in the bank', () => {
    expect(SOUNDS['music-pad-warm']).toBeTruthy();
    expect(SOUNDS['music-pad-day']).toBeTruthy();
  });

  it('raises warm above day under tension', () => {
    expect(soundGain('music-pad-warm')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('music-pad-warm')).toBeGreaterThan(soundGain('music-pad-day'));
    expect(soundGain('music-pad-tension')).toBeGreaterThan(soundGain('music-pad-warm'));
  });
});
