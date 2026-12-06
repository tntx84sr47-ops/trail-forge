/**
 * G482: music melody / percussion presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G482 music lead presence gain', () => {
  it('keeps melody and percussion in the bank', () => {
    expect(SOUNDS['music-melody']).toBeTruthy();
    expect(SOUNDS['music-percussion']).toBeTruthy();
  });

  it('raises leads above tension pad', () => {
    expect(soundGain('music-melody')).toBeGreaterThanOrEqual(0.64);
    expect(soundGain('music-percussion')).toBe(soundGain('music-melody'));
    expect(soundGain('music-melody')).toBeGreaterThan(soundGain('music-pad-tension'));
  });
});
