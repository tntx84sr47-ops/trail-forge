/**
 * G324: footstep presence above hoof floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G324 step presence gain', () => {
  it('keeps step cues in the bank', () => {
    expect(SOUNDS['step-grass']).toBeTruthy();
    expect(SOUNDS['step-stone']).toBeTruthy();
    expect(SOUNDS['step-wood']).toBeTruthy();
  });

  it('raises steps above hoof floor', () => {
    expect(soundGain('step-grass')).toBeGreaterThanOrEqual(0.7);
    expect(soundGain('step-stone')).toBe(soundGain('step-grass'));
    expect(soundGain('step-grass')).toBeGreaterThan(soundGain('hoof-grass'));
  });
});
