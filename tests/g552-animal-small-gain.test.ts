/**
 * G552: animal-small presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G552 animal-small presence gain', () => {
  it('keeps animal-small in the bank', () => {
    expect(SOUNDS['animal-small']).toBeTruthy();
  });

  it('raises small fauna to bed-night tier under deer', () => {
    expect(soundGain('animal-small')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('bed-night')).toBeGreaterThanOrEqual(soundGain('animal-small'));
    expect(soundGain('animal-deer')).toBeGreaterThan(soundGain('animal-small'));
  });
});
