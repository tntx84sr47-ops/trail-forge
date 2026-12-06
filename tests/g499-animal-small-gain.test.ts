/**
 * G499: animal-small presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G499 animal-small presence gain', () => {
  it('keeps animal-small in the bank', () => {
    expect(SOUNDS['animal-small']).toBeTruthy();
  });

  it('raises small fauna above generic floor but below deer', () => {
    expect(soundGain('animal-small')).toBeGreaterThanOrEqual(0.7);
    expect(soundGain('animal-deer')).toBeGreaterThan(soundGain('animal-small'));
  });
});
