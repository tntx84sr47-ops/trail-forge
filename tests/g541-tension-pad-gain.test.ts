/**
 * G541: tension pad presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G541 tension pad presence gain', () => {
  it('keeps tension pad in the bank', () => {
    expect(SOUNDS['music-pad-tension']).toBeTruthy();
  });

  it('raises tension above day pads under leads', () => {
    expect(soundGain('music-pad-tension')).toBeGreaterThanOrEqual(0.64);
    expect(soundGain('music-pad-tension')).toBeGreaterThan(soundGain('music-pad-day'));
    expect(soundGain('music-melody')).toBeGreaterThan(soundGain('music-pad-tension'));
  });
});
