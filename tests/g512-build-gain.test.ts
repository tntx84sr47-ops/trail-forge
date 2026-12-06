/**
 * G512: build place / complete presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G512 build place / complete presence gain', () => {
  it('keeps build and build-complete in the bank', () => {
    expect(SOUNDS.build).toBeTruthy();
    expect(SOUNDS['build-complete']).toBeTruthy();
  });

  it('raises place thud and keeps complete above it', () => {
    expect(soundGain('build')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('build')).toBeGreaterThan(soundGain('pickup'));
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('build'));
    expect(soundGain('build-complete')).toBeGreaterThanOrEqual(0.94);
  });
});
