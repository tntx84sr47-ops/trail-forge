/**
 * G772: world pickup presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G772 pickup presence gain', () => {
  it('keeps pickup in the bank', () => {
    expect(SOUNDS.pickup).toBeTruthy();
  });

  it('raises pickup under build above toast', () => {
    expect(soundGain('pickup')).toBeGreaterThanOrEqual(0.96);
    expect(soundGain('build')).toBeGreaterThan(soundGain('pickup'));
    expect(soundGain('pickup')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
