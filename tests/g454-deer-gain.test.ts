/**
 * G454: deer call presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G454 animal-deer presence gain', () => {
  it('keeps animal-deer in the bank', () => {
    expect(SOUNDS['animal-deer']).toBeTruthy();
  });

  it('raises deer above fauna floor', () => {
    expect(soundGain('animal-deer')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('animal-deer')).toBe(soundGain('animal-bird'));
    expect(soundGain('animal-deer')).toBeLessThan(soundGain('animal-frog'));
  });
});
