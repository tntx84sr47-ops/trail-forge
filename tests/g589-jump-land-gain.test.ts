/**
 * G589: jump / land / swim presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G589 jump / land presence gain', () => {
  it('keeps jump and land cues in the bank', () => {
    expect(SOUNDS.jump).toBeTruthy();
    expect(SOUNDS['land-soft']).toBeTruthy();
  });

  it('raises locomotion cues together', () => {
    expect(soundGain('jump')).toBeGreaterThanOrEqual(0.94);
    expect(soundGain('land-hard')).toBe(soundGain('jump'));
    expect(soundGain('land-soft')).toBe(soundGain('jump'));
    expect(soundGain('swim')).toBe(soundGain('jump'));
  });
});
