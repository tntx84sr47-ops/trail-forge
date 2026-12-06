/**
 * G732: net / lasso / dart presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G732 net/lasso/dart presence gain', () => {
  it('keeps throw cues in the bank', () => {
    expect(SOUNDS.net).toBeTruthy();
    expect(SOUNDS.lasso).toBeTruthy();
    expect(SOUNDS.dart).toBeTruthy();
  });

  it('raises throws above toast under capture', () => {
    expect(soundGain('net')).toBeGreaterThanOrEqual(0.94);
    expect(soundGain('lasso')).toBe(soundGain('net'));
    expect(soundGain('dart')).toBe(soundGain('net'));
    expect(soundGain('capture')).toBeGreaterThan(soundGain('net'));
    expect(soundGain('net')).toBeGreaterThan(soundGain('ui-toast'));
  });
});

