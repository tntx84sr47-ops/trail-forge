/**
 * G359: warm/sunset pad presence above day floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G359 warm/sunset pad presence gain', () => {
  it('keeps warm and sunset pads in the bank', () => {
    expect(SOUNDS['music-pad-warm']).toBeTruthy();
    expect(SOUNDS['music-pad-sunset']).toBeTruthy();
  });

  it('raises warm/sunset above day pad floor', () => {
    expect(soundGain('music-pad-warm')).toBeGreaterThanOrEqual(0.56);
    expect(soundGain('music-pad-sunset')).toBe(soundGain('music-pad-warm'));
    expect(soundGain('music-pad-warm')).toBeGreaterThan(soundGain('music-pad-day'));
    expect(soundGain('music-pad-tension')).toBeGreaterThan(soundGain('music-pad-warm'));
  });
});
