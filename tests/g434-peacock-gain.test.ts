/**
 * G434: peacock call presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G434 animal-peacock presence gain', () => {
  it('keeps animal-peacock in the bank', () => {
    expect(SOUNDS['animal-peacock']).toBeTruthy();
  });

  it('raises peacock above fauna floor', () => {
    expect(soundGain('animal-peacock')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-peacock')).toBe(soundGain('animal-heron'));
    expect(soundGain('animal-peacock')).toBeLessThan(soundGain('animal-wolf'));
  });
});
