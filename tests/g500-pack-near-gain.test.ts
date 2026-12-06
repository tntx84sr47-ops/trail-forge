/**
 * G500: pack near/ready presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G500 pack-near presence gain', () => {
  it('keeps pack-near / pack-ready in the bank', () => {
    expect(SOUNDS['pack-near']).toBeTruthy();
    expect(SOUNDS['pack-ready']).toBeTruthy();
  });

  it('raises pack approach to seasonal-chime tier', () => {
    expect(soundGain('pack-near')).toBeGreaterThanOrEqual(0.92);
    expect(soundGain('pack-ready')).toBe(soundGain('pack-near'));
    expect(soundGain('pack-near')).toBe(soundGain('seasonal-chime'));
  });
});
