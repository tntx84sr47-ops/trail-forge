/**
 * G540: deer / lizard / bird presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G540 deer / lizard / bird presence gain', () => {
  it('keeps fauna calls in the bank', () => {
    expect(SOUNDS['animal-deer']).toBeTruthy();
    expect(SOUNDS['animal-lizard']).toBeTruthy();
    expect(SOUNDS['animal-bird']).toBeTruthy();
  });

  it('raises forest fauna above small floor', () => {
    expect(soundGain('animal-deer')).toBeGreaterThanOrEqual(0.76);
    expect(soundGain('animal-lizard')).toBe(soundGain('animal-deer'));
    expect(soundGain('animal-bird')).toBe(soundGain('animal-deer'));
    expect(soundGain('animal-deer')).toBeGreaterThan(soundGain('animal-small'));
  });
});
