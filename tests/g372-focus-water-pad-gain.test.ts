/**
 * G372: focus/water/rain pad presence above day floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G372 focus/water/rain pad presence gain', () => {
  it('keeps focus/water/rain pads in the bank', () => {
    expect(SOUNDS['music-pad-focus']).toBeTruthy();
    expect(SOUNDS['music-pad-water']).toBeTruthy();
    expect(SOUNDS['music-pad-rain']).toBeTruthy();
  });

  it('raises focus/water/rain above day pad floor', () => {
    expect(soundGain('music-pad-focus')).toBeGreaterThanOrEqual(0.56);
    expect(soundGain('music-pad-water')).toBe(soundGain('music-pad-focus'));
    expect(soundGain('music-pad-rain')).toBe(soundGain('music-pad-focus'));
    expect(soundGain('music-pad-focus')).toBeGreaterThan(soundGain('music-pad-day'));
  });
});
