/**
 * G404: campfire spot ambience presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G404 spot-fire presence gain', () => {
  it('keeps spot-fire in the bank', () => {
    expect(SOUNDS['spot-fire']).toBeTruthy();
  });

  it('raises fire spot to the elevated shore tier', () => {
    expect(soundGain('spot-fire')).toBeGreaterThanOrEqual(0.7);
    expect(soundGain('spot-fire')).toBe(soundGain('spot-shore'));
    expect(soundGain('spot-fire')).toBeLessThan(soundGain('spot-village'));
  });
});
