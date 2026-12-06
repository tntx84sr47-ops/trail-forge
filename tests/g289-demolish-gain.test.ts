/**
 * G289: demolish presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G289 demolish presence gain', () => {
  it('keeps demolish in the bank', () => {
    expect(SOUNDS.demolish).toBeTruthy();
  });

  it('raises demolish above the default toast floor', () => {
    expect(soundGain('demolish')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('demolish')).toBe(soundGain('craft'));
    expect(soundGain('demolish')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
