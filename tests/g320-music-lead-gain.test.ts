/**
 * G320: music melody / percussion presence above pad floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G320 music lead presence gain', () => {
  it('keeps melody and percussion in the bank', () => {
    expect(SOUNDS['music-melody']).toBeTruthy();
    expect(SOUNDS['music-percussion']).toBeTruthy();
  });

  it('raises leads above pad floor', () => {
    expect(soundGain('music-melody')).toBeGreaterThanOrEqual(0.6);
    expect(soundGain('music-percussion')).toBe(soundGain('music-melody'));
    expect(soundGain('music-melody')).toBeGreaterThan(soundGain('music-pad-day'));
  });
});
