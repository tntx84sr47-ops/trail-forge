/**
 * G602: travel music pads presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G602 travel pads presence gain', () => {
  it('keeps travel pads in the bank', () => {
    expect(SOUNDS['music-pad-warm']).toBeTruthy();
    expect(SOUNDS['music-pad-day']).toBeTruthy();
  });

  it('raises travel pads above day under tension', () => {
    expect(soundGain('music-pad-warm')).toBeGreaterThanOrEqual(0.62);
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.6);
    expect(soundGain('music-pad-warm')).toBeGreaterThan(soundGain('music-pad-day'));
    expect(soundGain('music-pad-tension')).toBeGreaterThan(soundGain('music-pad-warm'));
  });
});
