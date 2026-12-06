/**
 * G558: pack-near / pack-ready presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G558 pack-near presence gain', () => {
  it('keeps pack approach cues in the bank', () => {
    expect(SOUNDS['pack-near']).toBeTruthy();
    expect(SOUNDS['pack-ready']).toBeTruthy();
  });

  it('raises pack approach to seasonal tier', () => {
    expect(soundGain('pack-near')).toBeGreaterThanOrEqual(0.96);
    expect(soundGain('pack-ready')).toBe(soundGain('pack-near'));
    expect(soundGain('pack-near')).toBe(soundGain('seasonal-chime'));
  });
});
