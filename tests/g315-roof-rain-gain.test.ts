/**
 * G315: roof-rain ambience presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G315 roof-rain presence gain', () => {
  it('keeps roof-rain in the bank', () => {
    expect(SOUNDS['roof-rain']).toBeTruthy();
  });

  it('raises roof-rain above spot ambience floor', () => {
    expect(soundGain('roof-rain')).toBeGreaterThanOrEqual(0.7);
    // G498: roof-rain matches village / sits above fire
    expect(soundGain('roof-rain')).toBeGreaterThan(soundGain('spot-fire'));
    expect(soundGain('roof-rain')).toBe(soundGain('spot-village'));
    expect(soundGain('roof-rain')).toBeLessThan(soundGain('splash'));
  });
});
