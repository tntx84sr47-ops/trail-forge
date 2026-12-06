/**
 * G295: jump / land-hard presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G295 jump / land presence gain', () => {
  it('keeps jump and land-hard in the bank', () => {
    expect(SOUNDS.jump).toBeTruthy();
    expect(SOUNDS['land-hard']).toBeTruthy();
  });

  it('raises jump/land-hard above the default toast floor', () => {
    expect(soundGain('jump')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('land-hard')).toBe(soundGain('jump'));
    expect(soundGain('jump')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
