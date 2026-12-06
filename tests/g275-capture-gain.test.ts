/**
 * G275: capture presence gain for net/lasso fantasy.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G275 capture presence gain', () => {
  it('keeps capture in the bank', () => {
    expect(SOUNDS.capture).toBeTruthy();
  });

  it('raises capture above the default toast floor', () => {
    expect(soundGain('capture')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('capture')).toBe(soundGain('goal'));
    expect(soundGain('capture')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
