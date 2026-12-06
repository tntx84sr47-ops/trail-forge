/**
 * G319: night bed ambience presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G319 bed ambience presence gain', () => {
  it('keeps bed cues in the bank', () => {
    expect(SOUNDS['bed-night']).toBeTruthy();
    expect(SOUNDS['bed-cicadas']).toBeTruthy();
  });

  it('raises beds above animal floor under compressor', () => {
    expect(soundGain('bed-night')).toBeGreaterThanOrEqual(0.7);
    expect(soundGain('bed-cicadas')).toBe(soundGain('bed-night'));
    expect(soundGain('bed-night')).toBeGreaterThan(soundGain('animal-deer'));
  });
});
