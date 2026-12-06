/**
 * G450: bird chirp presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G450 animal-bird presence gain', () => {
  it('keeps animal-bird in the bank', () => {
    expect(SOUNDS['animal-bird']).toBeTruthy();
  });

  it('raises bird above fauna floor', () => {
    expect(soundGain('animal-bird')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('animal-bird')).toBe(soundGain('animal-lizard'));
    expect(soundGain('animal-bird')).toBeLessThan(soundGain('animal-osprey'));
  });
});
