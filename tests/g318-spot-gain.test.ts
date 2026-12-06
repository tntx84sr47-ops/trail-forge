/**
 * G318: diegetic spot ambience presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G318 spot ambience presence gain', () => {
  it('keeps spot cues in the bank', () => {
    expect(SOUNDS['spot-fire']).toBeTruthy();
    expect(SOUNDS['spot-village']).toBeTruthy();
    expect(SOUNDS['spot-shore']).toBeTruthy();
  });

  it('raises spots under compressor but below roof-rain', () => {
    // G404/G394: fire + shore sit above the G318 floor; G351 village above both
    expect(soundGain('spot-fire')).toBeGreaterThanOrEqual(0.7);
    expect(soundGain('spot-shore')).toBe(soundGain('spot-fire'));
    expect(soundGain('spot-village')).toBeGreaterThan(soundGain('spot-fire'));
    expect(soundGain('roof-rain')).toBeGreaterThanOrEqual(soundGain('spot-fire'));
  });
});
