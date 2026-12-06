/**
 * G424: osprey cry presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G424 animal-osprey presence gain', () => {
  it('keeps animal-osprey in the bank', () => {
    expect(SOUNDS['animal-osprey']).toBeTruthy();
  });

  it('raises osprey above fauna floor', () => {
    expect(soundGain('animal-osprey')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-osprey')).toBe(soundGain('animal-frog'));
    expect(soundGain('animal-osprey')).toBeLessThan(soundGain('animal-wolf'));
  });
});
