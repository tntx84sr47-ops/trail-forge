/**
 * G337: music pad presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G337 music pad presence gain', () => {
  it('keeps pads in the bank', () => {
    expect(SOUNDS['music-pad-day']).toBeTruthy();
    expect(SOUNDS['music-pad-night']).toBeTruthy();
  });

  it('raises pads under compressor but keeps leads above', () => {
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.52);
    // Night pad may sit at/above day (campfire travel presence); both stay under melody.
    expect(soundGain('music-pad-night')).toBeGreaterThanOrEqual(soundGain('music-pad-day'));
    expect(soundGain('music-melody')).toBeGreaterThan(soundGain('music-pad-day'));
  });
});
