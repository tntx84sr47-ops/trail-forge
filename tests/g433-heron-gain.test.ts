/**
 * G433: heron call presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G433 animal-heron presence gain', () => {
  it('keeps animal-heron in the bank', () => {
    expect(SOUNDS['animal-heron']).toBeTruthy();
  });

  it('raises heron above fauna floor', () => {
    expect(soundGain('animal-heron')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-heron')).toBe(soundGain('animal-crane'));
    expect(soundGain('animal-heron')).toBeLessThan(soundGain('animal-crocodile'));
  });
});
