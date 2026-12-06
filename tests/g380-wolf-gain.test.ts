/**
 * G380: wolf howl presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G380 animal-wolf presence gain', () => {
  it('keeps animal-wolf in the bank', () => {
    expect(SOUNDS['animal-wolf']).toBeTruthy();
  });

  it('raises wolf above fauna floor', () => {
    expect(soundGain('animal-wolf')).toBeGreaterThanOrEqual(0.75);
    expect(soundGain('animal-wolf')).toBeGreaterThan(soundGain('animal-deer'));
    expect(soundGain('animal-wolf')).toBe(soundGain('animal-fear'));
  });
});
