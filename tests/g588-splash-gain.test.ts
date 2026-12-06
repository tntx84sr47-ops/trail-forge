/**
 * G588: splash / water-exit presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G588 splash presence gain', () => {
  it('keeps splash cues in the bank', () => {
    expect(SOUNDS.splash).toBeTruthy();
  });

  it('raises splash to hard-land tier', () => {
    expect(soundGain('splash')).toBeGreaterThanOrEqual(0.94);
    expect(soundGain('water-exit')).toBe(soundGain('splash'));
    expect(soundGain('splash')).toBe(soundGain('land-hard'));
  });
});
