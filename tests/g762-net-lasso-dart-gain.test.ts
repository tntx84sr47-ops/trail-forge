/**
 * G762: net / lasso / dart throw presence raise (capture stays above).
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G762 net / lasso / dart presence gain', () => {
  it('keeps throw tools in the bank', () => {
    expect(SOUNDS.net).toBeTruthy();
    expect(SOUNDS.lasso).toBeTruthy();
    expect(SOUNDS.dart).toBeTruthy();
  });

  it('raises throw tools under capture above toast', () => {
    expect(soundGain('net')).toBeGreaterThanOrEqual(0.96);
    expect(soundGain('lasso')).toBe(soundGain('net'));
    expect(soundGain('dart')).toBe(soundGain('net'));
    expect(soundGain('capture')).toBeGreaterThan(soundGain('net'));
    expect(soundGain('net')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
