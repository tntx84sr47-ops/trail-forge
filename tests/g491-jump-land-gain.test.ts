/**
 * G491: jump / hard land presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G491 jump / land-hard presence gain', () => {
  it('keeps jump and land-hard in the bank', () => {
    expect(SOUNDS.jump).toBeTruthy();
    expect(SOUNDS['land-hard']).toBeTruthy();
  });

  it('raises jump/land-hard above prior floor', () => {
    expect(soundGain('jump')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('land-hard')).toBe(soundGain('jump'));
    expect(soundGain('jump')).toBe(soundGain('land-soft'));
  });
});
