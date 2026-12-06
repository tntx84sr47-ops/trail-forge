/**
 * G341: generic horse-* presence floor above hoof.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G341 horse floor presence gain', () => {
  it('keeps horse-dash in the bank above the generic floor', () => {
    expect(SOUNDS['horse-dash']).toBeTruthy();
    expect(soundGain('horse-dash')).toBeGreaterThan(soundGain('hoof-grass'));
  });

  it('raises generic horse-* above hoof floor', () => {
    // horse-* without a dedicated early return uses the G341 floor
    expect(soundGain('horse-dash')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('horse-mount')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('horse-mount')).toBeGreaterThan(soundGain('hoof-grass'));
  });
});
