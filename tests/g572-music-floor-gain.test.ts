/**
 * G572: generic music-* floor raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G572 music floor presence gain', () => {
  it('keeps leads above pads above generic music floor', () => {
    expect(SOUNDS['music-melody']).toBeTruthy();
    expect(soundGain('music-melody')).toBeGreaterThan(soundGain('music-pad-tension'));
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.58);
  });
});
