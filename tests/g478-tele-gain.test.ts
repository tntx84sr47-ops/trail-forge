/**
 * G478: telegraph sting presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G478 tele sting presence gain', () => {
  it('keeps telegraph cues in the bank', () => {
    expect(SOUNDS['tele-circle']).toBeTruthy();
  });

  it('raises tele stings above prior floor', () => {
    expect(soundGain('tele-circle')).toBeGreaterThanOrEqual(0.84);
    expect(soundGain('tele-cone')).toBe(soundGain('tele-circle'));
    expect(soundGain('tele-strip')).toBe(soundGain('tele-circle'));
  });
});
