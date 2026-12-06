/**
 * G292: travel sting presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G292 travel presence gain', () => {
  it('keeps travel in the bank', () => {
    expect(SOUNDS.travel).toBeTruthy();
  });

  it('raises travel above the default toast floor', () => {
    expect(soundGain('travel')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('travel')).toBe(soundGain('goal'));
    expect(soundGain('travel')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
