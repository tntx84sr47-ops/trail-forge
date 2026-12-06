/**
 * G444: ibis call presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G444 animal-ibis presence gain', () => {
  it('keeps animal-ibis in the bank', () => {
    expect(SOUNDS['animal-ibis']).toBeTruthy();
  });

  it('raises ibis above fauna floor', () => {
    expect(soundGain('animal-ibis')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-ibis')).toBe(soundGain('animal-pelican'));
    expect(soundGain('animal-ibis')).toBeLessThan(soundGain('animal-wolf'));
  });
});
