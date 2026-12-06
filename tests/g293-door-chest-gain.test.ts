/**
 * G293: door / chest furniture presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G293 door / chest presence gain', () => {
  it('keeps door and chest cues in the bank', () => {
    expect(SOUNDS['door-open']).toBeTruthy();
    expect(SOUNDS['door-close']).toBeTruthy();
    expect(SOUNDS['door-lock']).toBeTruthy();
    expect(SOUNDS.chest).toBeTruthy();
  });

  it('raises door/chest above the default toast floor', () => {
    expect(soundGain('door-open')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('door-close')).toBe(soundGain('door-open'));
    expect(soundGain('chest')).toBe(soundGain('door-open'));
    expect(soundGain('door-open')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
