/**
 * G502: pack load/deliver presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G502 pack-load presence gain', () => {
  it('keeps pack-load / pack-deliver in the bank', () => {
    expect(SOUNDS['pack-load']).toBeTruthy();
    expect(SOUNDS['pack-deliver']).toBeTruthy();
  });

  it('raises load/deliver to pack-near tier', () => {
    expect(soundGain('pack-load')).toBeGreaterThanOrEqual(0.92);
    expect(soundGain('pack-deliver')).toBe(soundGain('pack-load'));
    expect(soundGain('pack-load')).toBe(soundGain('pack-near'));
  });
});
