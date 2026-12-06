/**
 * G611: step / hoof presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G611 step / hoof presence gain', () => {
  it('keeps step and hoof cues in the bank', () => {
    expect(SOUNDS['step-grass']).toBeTruthy();
    expect(SOUNDS['hoof-grass']).toBeTruthy();
  });

  it('raises steps above hoof', () => {
    expect(soundGain('step-grass')).toBeGreaterThanOrEqual(0.76);
    expect(soundGain('hoof-grass')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('step-grass')).toBeGreaterThan(soundGain('hoof-grass'));
  });
});
