/**
 * G290: build place thud presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G290 build presence gain', () => {
  it('keeps build in the bank', () => {
    expect(SOUNDS.build).toBeTruthy();
  });

  it('raises build above the default toast floor', () => {
    expect(soundGain('build')).toBeGreaterThanOrEqual(0.85);
    // G512: place thud sits above pickup ping
    expect(soundGain('build')).toBeGreaterThan(soundGain('pickup'));
    expect(soundGain('build')).toBeGreaterThan(soundGain('ui-toast'));
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('build'));
  });
});
