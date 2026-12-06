/**
 * G442: flamingo call presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G442 animal-flamingo presence gain', () => {
  it('keeps animal-flamingo in the bank', () => {
    expect(SOUNDS['animal-flamingo']).toBeTruthy();
  });

  it('raises flamingo above fauna floor', () => {
    expect(soundGain('animal-flamingo')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-flamingo')).toBe(soundGain('animal-peacock'));
    expect(soundGain('animal-flamingo')).toBeLessThan(soundGain('animal-wolf'));
  });
});
