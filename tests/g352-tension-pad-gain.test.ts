/**
 * G352: tension pad presence above day/night pads.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G352 tension pad presence gain', () => {
  it('keeps music-pad-tension in the bank', () => {
    expect(SOUNDS['music-pad-tension']).toBeTruthy();
  });

  it('raises tension pad above day pad', () => {
    expect(soundGain('music-pad-tension')).toBeGreaterThanOrEqual(0.6);
    expect(soundGain('music-pad-tension')).toBeGreaterThan(soundGain('music-pad-day'));
  });
});
