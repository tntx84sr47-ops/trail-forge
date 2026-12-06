/**
 * G306: soft-surface / water hit presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G306 hit-grass / hit-water presence gain', () => {
  it('keeps soft hit cues in the bank', () => {
    expect(SOUNDS['hit-grass']).toBeTruthy();
    expect(SOUNDS['hit-water']).toBeTruthy();
  });

  it('raises soft hits above the default toast floor', () => {
    expect(soundGain('hit-grass')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('hit-water')).toBe(soundGain('hit-grass'));
    expect(soundGain('hit-grass')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
