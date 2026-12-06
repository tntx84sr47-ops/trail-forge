/**
 * G518: footstep presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G518 step presence gain', () => {
  it('keeps step cues in the bank', () => {
    expect(SOUNDS['step-grass']).toBeTruthy();
  });

  it('raises steps above hoof floor', () => {
    expect(soundGain('step-grass')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('step-stone')).toBe(soundGain('step-grass'));
    expect(soundGain('step-grass')).toBeGreaterThan(soundGain('hoof-grass'));
  });
});
