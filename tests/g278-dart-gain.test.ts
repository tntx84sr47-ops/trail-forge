/**
 * G278: dart throw presence gain (with net/lasso tier).
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G278 dart presence gain', () => {
  it('keeps dart in the bank', () => {
    expect(SOUNDS.dart).toBeTruthy();
  });

  it('raises dart to the net/lasso throw tier', () => {
    expect(soundGain('dart')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('dart')).toBe(soundGain('net'));
    expect(soundGain('dart')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
