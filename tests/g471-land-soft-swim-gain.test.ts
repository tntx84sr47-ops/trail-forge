/**
 * G471: soft land / swim presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G471 land-soft / swim presence gain', () => {
  it('keeps soft land and swim in the bank', () => {
    expect(SOUNDS['land-soft']).toBeTruthy();
    expect(SOUNDS['swim']).toBeTruthy();
  });

  it('raises soft land / swim to hard-land tier', () => {
    expect(soundGain('land-soft')).toBeGreaterThanOrEqual(0.86);
    expect(soundGain('swim')).toBe(soundGain('land-soft'));
    expect(soundGain('land-soft')).toBe(soundGain('land-hard'));
  });
});
