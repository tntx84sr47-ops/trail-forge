/**
 * G508: pack-cancel presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G508 pack-cancel presence gain', () => {
  it('keeps pack-cancel in the bank', () => {
    expect(SOUNDS['pack-cancel']).toBeTruthy();
  });

  it('raises pack-cancel to eat tier', () => {
    expect(soundGain('pack-cancel')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('pack-cancel')).toBe(soundGain('eat'));
    expect(soundGain('pack-cancel')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
