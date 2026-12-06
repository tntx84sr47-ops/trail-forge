/**
 * G283: build-complete presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G283 build-complete presence gain', () => {
  it('keeps build-complete in the bank', () => {
    expect(SOUNDS['build-complete']).toBeTruthy();
  });

  it('raises build-complete above the default toast floor', () => {
    expect(soundGain('build-complete')).toBeGreaterThanOrEqual(0.88);
    // G512: complete chime sits above craft ding
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('craft'));
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
