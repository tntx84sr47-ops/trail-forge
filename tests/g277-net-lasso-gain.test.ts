/**
 * G277: net / lasso throw presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G277 net / lasso presence gain', () => {
  it('keeps net and lasso in the bank', () => {
    expect(SOUNDS.net).toBeTruthy();
    expect(SOUNDS.lasso).toBeTruthy();
  });

  it('raises net/lasso above the default toast floor', () => {
    expect(soundGain('net')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('lasso')).toBe(soundGain('net'));
    expect(soundGain('dart')).toBe(soundGain('net'));
    expect(soundGain('net')).toBeGreaterThan(soundGain('ui-toast'));
    expect(soundGain('capture')).toBeGreaterThan(soundGain('net'));
  });
});
