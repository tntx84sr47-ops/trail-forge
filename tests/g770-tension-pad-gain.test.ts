/**
 * G770: tension pad presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G770 tension pad presence gain', () => {
  it('keeps tension pad in the bank', () => {
    expect(SOUNDS['music-pad-tension']).toBeTruthy();
  });

  it('raises tension above warm/day under music leads', () => {
    expect(soundGain('music-pad-tension')).toBeGreaterThanOrEqual(0.76);
    expect(soundGain('music-pad-tension')).toBeGreaterThan(soundGain('music-pad-warm'));
    expect(soundGain('music-melody')).toBeGreaterThan(soundGain('music-pad-tension'));
  });
});
