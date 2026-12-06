/**
 * G432: crane call presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G432 animal-crane presence gain', () => {
  it('keeps animal-crane in the bank', () => {
    expect(SOUNDS['animal-crane']).toBeTruthy();
  });

  it('raises crane above fauna floor', () => {
    expect(soundGain('animal-crane')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-crane')).toBe(soundGain('animal-osprey'));
    expect(soundGain('animal-crane')).toBeLessThan(soundGain('animal-wolf'));
  });
});
