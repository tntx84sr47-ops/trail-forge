/**
 * G448: spoonbill call presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G448 animal-spoonbill presence gain', () => {
  it('keeps animal-spoonbill in the bank', () => {
    expect(SOUNDS['animal-spoonbill']).toBeTruthy();
  });

  it('raises spoonbill above fauna floor', () => {
    expect(soundGain('animal-spoonbill')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-spoonbill')).toBe(soundGain('animal-ibis'));
    expect(soundGain('animal-spoonbill')).toBeLessThan(soundGain('animal-wolf'));
  });
});
