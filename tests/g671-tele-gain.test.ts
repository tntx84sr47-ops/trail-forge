/**
 * G671: telegraph sting presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G671 telegraph presence gain', () => {
  it('keeps tele stings in the bank', () => {
    expect(SOUNDS['tele-circle']).toBeTruthy();
  });

  it('raises tele stings for phone combat readability', () => {
    expect(soundGain('tele-circle')).toBeGreaterThanOrEqual(0.94);
    expect(soundGain('tele-cone')).toBe(soundGain('tele-circle'));
    expect(soundGain('tele-strip')).toBe(soundGain('tele-circle'));
    expect(soundGain('tele-circle')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
