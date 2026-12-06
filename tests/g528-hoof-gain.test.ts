/**
 * G528: hoof presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G528 hoof presence gain', () => {
  it('keeps hoof cues in the bank', () => {
    expect(SOUNDS['hoof-grass']).toBeTruthy();
  });

  it('raises hoof under steps', () => {
    expect(soundGain('hoof-grass')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('hoof-stone')).toBe(soundGain('hoof-grass'));
    expect(soundGain('step-grass')).toBeGreaterThan(soundGain('hoof-grass'));
  });
});
