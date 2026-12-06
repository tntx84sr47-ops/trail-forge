/**
 * G592: build place presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G592 build presence gain', () => {
  it('keeps build in the bank', () => {
    expect(SOUNDS.build).toBeTruthy();
  });

  it('raises place thud under complete chime', () => {
    expect(soundGain('build')).toBeGreaterThanOrEqual(0.94);
    expect(soundGain('build')).toBeGreaterThan(soundGain('pickup'));
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('build'));
  });
});
