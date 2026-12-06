/**
 * G244: horse-mount presence gain for mount edge + dismiss toast.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G244 horse-mount presence gain', () => {
  it('keeps horse-mount in the bank', () => {
    expect(SOUNDS['horse-mount']).toBeTruthy();
  });

  it('raises horse-mount above generic horse-* / toast floor', () => {
    expect(soundGain('horse-mount')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('horse-mount')).toBeGreaterThan(soundGain('horse-snort'));
    expect(soundGain('horse-mount')).toBe(soundGain('horse-feed'));
    expect(soundGain('horse-mount')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
