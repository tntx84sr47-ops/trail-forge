/**
 * G273: goal / skill-point presence gain for quest retention.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G273 goal / skill presence gain', () => {
  it('keeps goal and skill-point in the bank', () => {
    expect(SOUNDS.goal).toBeTruthy();
    expect(SOUNDS['skill-point']).toBeTruthy();
  });

  it('raises goal and skill-point above the default toast floor', () => {
    expect(soundGain('goal')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('skill-point')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('goal')).toBe(soundGain('skill-point'));
    expect(soundGain('goal')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
