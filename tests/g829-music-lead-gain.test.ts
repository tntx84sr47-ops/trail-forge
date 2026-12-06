/**
 * G829: music melody / percussion presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G829 music lead presence gain', () => {
  it('keeps music leads in the bank', () => {
    expect(SOUNDS['music-melody']).toBeTruthy();
    expect(SOUNDS['music-percussion']).toBeTruthy();
  });

  it('raises leads above tension and day pads', () => {
    expect(soundGain('music-melody')).toBeGreaterThanOrEqual(0.86);
    expect(soundGain('music-percussion')).toBe(soundGain('music-melody'));
    expect(soundGain('music-melody')).toBeGreaterThan(soundGain('music-pad-tension'));
    expect(soundGain('music-melody')).toBeGreaterThan(soundGain('music-pad-day'));
  });
});
