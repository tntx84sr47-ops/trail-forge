/**
 * G490: splash / water-exit presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G490 splash presence gain', () => {
  it('keeps splash and water-exit in the bank', () => {
    expect(SOUNDS.splash).toBeTruthy();
    expect(SOUNDS['water-exit']).toBeTruthy();
  });

  it('raises splash to hard-land tier', () => {
    expect(soundGain('splash')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('water-exit')).toBe(soundGain('splash'));
    expect(soundGain('splash')).toBe(soundGain('land-hard'));
  });
});
