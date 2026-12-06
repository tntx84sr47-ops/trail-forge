/**
 * G691: hoof floor presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G691 hoof floor presence gain', () => {
  it('keeps hoof cues in the bank', () => {
    expect(SOUNDS['hoof-grass']).toBeTruthy();
  });

  it('raises hoof under step and living-mount specials', () => {
    expect(soundGain('hoof-grass')).toBeGreaterThanOrEqual(0.78);
    expect(soundGain('step-grass')).toBeGreaterThan(soundGain('hoof-grass'));
    expect(soundGain('horse-feed')).toBeGreaterThan(soundGain('hoof-grass'));
  });
});
