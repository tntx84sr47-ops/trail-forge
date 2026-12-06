/**
 * G298: land-soft / swim presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G298 land-soft / swim presence gain', () => {
  it('keeps land-soft and swim in the bank', () => {
    expect(SOUNDS['land-soft']).toBeTruthy();
    expect(SOUNDS.swim).toBeTruthy();
  });

  it('raises land-soft/swim above the default toast floor', () => {
    expect(soundGain('land-soft')).toBeGreaterThanOrEqual(0.82);
    expect(soundGain('swim')).toBe(soundGain('land-soft'));
    expect(soundGain('land-soft')).toBeGreaterThan(soundGain('ui-toast'));
    // G471: soft land matches hard-land tier
    expect(soundGain('land-hard')).toBe(soundGain('land-soft'));
  });
});
