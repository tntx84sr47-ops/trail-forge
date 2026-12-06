/**
 * G531: roof-rain / village spot presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G531 roof / village presence gain', () => {
  it('keeps roof-rain and spot-village in the bank', () => {
    expect(SOUNDS['roof-rain']).toBeTruthy();
    expect(SOUNDS['spot-village']).toBeTruthy();
  });

  it('raises roof/village above fire spot together', () => {
    expect(soundGain('roof-rain')).toBeGreaterThanOrEqual(0.76);
    expect(soundGain('roof-rain')).toBe(soundGain('spot-village'));
    expect(soundGain('spot-village')).toBeGreaterThan(soundGain('spot-fire'));
  });
});
