/**
 * G413: frog croak presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G413 animal-frog presence gain', () => {
  it('keeps animal-frog in the bank', () => {
    expect(SOUNDS['animal-frog']).toBeTruthy();
  });

  it('raises frog above fauna floor', () => {
    expect(soundGain('animal-frog')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-frog')).toBeGreaterThan(soundGain('animal-deer'));
    expect(soundGain('animal-frog')).toBeLessThan(soundGain('animal-wolf'));
  });
});
