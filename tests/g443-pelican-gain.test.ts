/**
 * G443: pelican call presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G443 animal-pelican presence gain', () => {
  it('keeps animal-pelican in the bank', () => {
    expect(SOUNDS['animal-pelican']).toBeTruthy();
  });

  it('raises pelican above fauna floor', () => {
    expect(soundGain('animal-pelican')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-pelican')).toBe(soundGain('animal-flamingo'));
    expect(soundGain('animal-pelican')).toBeLessThan(soundGain('animal-crocodile'));
  });
});
