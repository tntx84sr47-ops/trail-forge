/**
 * G510: door / chest furniture presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G510 door / chest presence gain', () => {
  it('keeps door and chest in the bank', () => {
    expect(SOUNDS['door-open']).toBeTruthy();
    expect(SOUNDS.chest).toBeTruthy();
  });

  it('raises door/chest to craft tier', () => {
    expect(soundGain('door-open')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('door-close')).toBe(soundGain('door-open'));
    expect(soundGain('door-lock')).toBe(soundGain('door-open'));
    expect(soundGain('chest')).toBe(soundGain('door-open'));
    expect(soundGain('door-open')).toBe(soundGain('craft'));
  });
});
