/**
 * G560: pack-load / pack-deliver presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G560 pack-load presence gain', () => {
  it('keeps pack travel cues in the bank', () => {
    expect(SOUNDS['pack-load']).toBeTruthy();
    expect(SOUNDS['pack-deliver']).toBeTruthy();
  });

  it('raises load/deliver to pack-near tier', () => {
    expect(soundGain('pack-load')).toBeGreaterThanOrEqual(0.96);
    expect(soundGain('pack-deliver')).toBe(soundGain('pack-load'));
    expect(soundGain('pack-load')).toBe(soundGain('pack-near'));
  });
});
