/**
 * G393: crocodile growl presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G393 animal-crocodile presence gain', () => {
  it('keeps animal-crocodile in the bank', () => {
    expect(SOUNDS['animal-crocodile']).toBeTruthy();
  });

  it('raises crocodile above fauna floor', () => {
    expect(soundGain('animal-crocodile')).toBeGreaterThanOrEqual(0.75);
    expect(soundGain('animal-crocodile')).toBeGreaterThan(soundGain('animal-deer'));
    expect(soundGain('animal-crocodile')).toBe(soundGain('animal-wolf'));
  });
});
