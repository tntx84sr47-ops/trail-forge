/**
 * G338: hoof presence under compressor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G338 hoof presence gain', () => {
  it('keeps hoof cues in the bank', () => {
    expect(SOUNDS['hoof-grass']).toBeTruthy();
    expect(SOUNDS['hoof-stone']).toBeTruthy();
  });

  it('raises hoof under compressor but keeps steps above', () => {
    expect(soundGain('hoof-grass')).toBeGreaterThanOrEqual(0.68);
    expect(soundGain('hoof-stone')).toBe(soundGain('hoof-grass'));
    expect(soundGain('step-grass')).toBeGreaterThan(soundGain('hoof-grass'));
    expect(soundGain('horse-mount')).toBeGreaterThan(soundGain('hoof-grass'));
  });
});
