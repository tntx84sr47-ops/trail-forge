/**
 * G511: net / lasso / dart throw presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G511 net / lasso / dart presence gain', () => {
  it('keeps net, lasso, dart in the bank', () => {
    expect(SOUNDS.net).toBeTruthy();
    expect(SOUNDS.lasso).toBeTruthy();
    expect(SOUNDS.dart).toBeTruthy();
  });

  it('raises throw tools just under capture', () => {
    expect(soundGain('net')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('lasso')).toBe(soundGain('net'));
    expect(soundGain('dart')).toBe(soundGain('net'));
    expect(soundGain('capture')).toBeGreaterThan(soundGain('net'));
    expect(soundGain('net')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
