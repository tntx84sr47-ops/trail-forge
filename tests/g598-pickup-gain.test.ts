/**
 * G598: pickup presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G598 pickup presence gain', () => {
  it('keeps pickup in the bank', () => {
    expect(SOUNDS.pickup).toBeTruthy();
  });

  it('raises pickup under build place thud', () => {
    expect(soundGain('pickup')).toBeGreaterThanOrEqual(0.92);
    expect(soundGain('build')).toBeGreaterThan(soundGain('pickup'));
  });
});
