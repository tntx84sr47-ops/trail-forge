/**
 * G449: lizard rustle presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G449 animal-lizard presence gain', () => {
  it('keeps animal-lizard in the bank', () => {
    expect(SOUNDS['animal-lizard']).toBeTruthy();
  });

  it('raises lizard above fauna floor', () => {
    expect(soundGain('animal-lizard')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('animal-lizard')).toBeGreaterThan(soundGain('animal-small'));
    expect(soundGain('animal-lizard')).toBeLessThan(soundGain('animal-frog'));
  });
});
