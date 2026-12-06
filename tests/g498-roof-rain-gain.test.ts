/**
 * G498: roof rain presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G498 roof-rain presence gain', () => {
  it('keeps roof-rain in the bank', () => {
    expect(SOUNDS['roof-rain']).toBeTruthy();
  });

  it('raises roof-rain to village spot tier', () => {
    expect(soundGain('roof-rain')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('roof-rain')).toBe(soundGain('spot-village'));
    expect(soundGain('roof-rain')).toBeGreaterThan(soundGain('spot-fire'));
  });
});
