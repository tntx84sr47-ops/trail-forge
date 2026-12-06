/**
 * G294: splash / water-exit presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G294 splash presence gain', () => {
  it('keeps splash and water-exit in the bank', () => {
    expect(SOUNDS.splash).toBeTruthy();
    expect(SOUNDS['water-exit']).toBeTruthy();
  });

  it('raises splash/water-exit above the default toast floor', () => {
    expect(soundGain('splash')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('water-exit')).toBe(soundGain('splash'));
    expect(soundGain('splash')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
