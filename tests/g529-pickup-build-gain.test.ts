/**
 * G529: pickup / build presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G529 pickup / build presence gain', () => {
  it('keeps pickup and build in the bank', () => {
    expect(SOUNDS.pickup).toBeTruthy();
    expect(SOUNDS.build).toBeTruthy();
  });

  it('raises pickup and keeps build hierarchy', () => {
    expect(soundGain('pickup')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('build')).toBeGreaterThan(soundGain('pickup'));
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('build'));
  });
});
