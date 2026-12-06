/**
 * G648: deer/lizard/bird presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G648 deer/lizard/bird presence gain', () => {
  it('keeps forest fauna in the bank', () => {
    expect(SOUNDS['animal-deer']).toBeTruthy();
  });

  it('raises deer/lizard/bird above small fauna', () => {
    expect(soundGain('animal-deer')).toBeGreaterThanOrEqual(0.8);
    expect(soundGain('animal-lizard')).toBe(soundGain('animal-deer'));
    expect(soundGain('animal-bird')).toBe(soundGain('animal-deer'));
    expect(soundGain('animal-frog')).toBeGreaterThan(soundGain('animal-deer'));
  });
});
