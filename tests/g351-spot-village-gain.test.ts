/**
 * G351: village spot ambience presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G351 spot-village presence gain', () => {
  it('keeps spot-village in the bank', () => {
    expect(SOUNDS['spot-village']).toBeTruthy();
  });

  it('raises village spot above other diegetic spots', () => {
    expect(soundGain('spot-village')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('spot-village')).toBeGreaterThan(soundGain('spot-fire'));
    expect(soundGain('roof-rain')).toBeLessThanOrEqual(soundGain('spot-village'));
  });
});
