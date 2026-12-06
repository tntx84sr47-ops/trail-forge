/**
 * G284: pickup presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G284 pickup presence gain', () => {
  it('keeps pickup in the bank', () => {
    expect(SOUNDS.pickup).toBeTruthy();
  });

  it('raises pickup above the default toast floor', () => {
    expect(soundGain('pickup')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('pickup')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
