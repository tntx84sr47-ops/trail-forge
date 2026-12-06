/**
 * G501: horse feed/hurt presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G501 horse care presence gain', () => {
  it('keeps horse-feed / horse-hurt in the bank', () => {
    expect(SOUNDS['horse-feed']).toBeTruthy();
    expect(SOUNDS['horse-hurt']).toBeTruthy();
  });

  it('raises feed/hurt to dash tier', () => {
    expect(soundGain('horse-feed')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('horse-hurt')).toBe(soundGain('horse-feed'));
    expect(soundGain('horse-feed')).toBe(soundGain('horse-dash'));
  });
});
