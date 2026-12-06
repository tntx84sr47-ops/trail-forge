/**
 * G299: telegraph sting presence bump.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G299 telegraph presence gain', () => {
  it('keeps tele stings in the bank', () => {
    expect(SOUNDS['tele-circle']).toBeTruthy();
    expect(SOUNDS['tele-cone']).toBeTruthy();
    expect(SOUNDS['tele-strip']).toBeTruthy();
  });

  it('raises tele stings above the old 0.7 floor', () => {
    expect(soundGain('tele-circle')).toBeGreaterThanOrEqual(0.8);
    expect(soundGain('tele-cone')).toBe(soundGain('tele-circle'));
    expect(soundGain('tele-strip')).toBe(soundGain('tele-circle'));
    // G478: tele sits above the ui-toast floor
    expect(soundGain('tele-circle')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
