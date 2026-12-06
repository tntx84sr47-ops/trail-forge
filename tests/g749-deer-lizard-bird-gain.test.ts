/**
 * G749: deer/lizard/bird presence raise (wetland/threat stay above).
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G749 deer/lizard/bird presence gain', () => {
  it('keeps forest fauna in the bank', () => {
    expect(SOUNDS['animal-deer']).toBeTruthy();
  });

  it('raises deer/lizard/bird above small fauna under wetland', () => {
    expect(soundGain('animal-deer')).toBeGreaterThanOrEqual(0.86);
    expect(soundGain('animal-lizard')).toBe(soundGain('animal-deer'));
    expect(soundGain('animal-bird')).toBe(soundGain('animal-deer'));
    expect(soundGain('animal-frog')).toBeGreaterThan(soundGain('animal-deer'));
    expect(soundGain('animal-fear')).toBeGreaterThan(soundGain('animal-frog'));
  });
});
