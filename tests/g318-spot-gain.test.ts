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
    expect(soundGain('spot-fire')).toBeGreaterThanOrEqual(0.65);
    // G394: shore sits above the generic spot floor
    expect(soundGain('spot-shore')).toBeGreaterThan(soundGain('spot-fire'));
    // G351: village sits above the generic spot floor
    expect(soundGain('spot-village')).toBeGreaterThan(soundGain('spot-fire'));
    expect(soundGain('roof-rain')).toBeGreaterThan(soundGain('spot-fire'));
  });
});
