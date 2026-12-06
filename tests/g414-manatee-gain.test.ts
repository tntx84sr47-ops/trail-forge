/**
 * G414: manatee call presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G414 animal-manatee presence gain', () => {
  it('keeps animal-manatee in the bank', () => {
    expect(SOUNDS['animal-manatee']).toBeTruthy();
  });

  it('raises manatee above fauna floor', () => {
    expect(soundGain('animal-manatee')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('animal-manatee')).toBe(soundGain('animal-frog'));
    expect(soundGain('animal-manatee')).toBeLessThan(soundGain('animal-crocodile'));
  });
});
