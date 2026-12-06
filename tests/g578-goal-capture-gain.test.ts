/**
 * G578: goal / skill / capture presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G578 goal / capture presence gain', () => {
  it('keeps goal and capture in the bank', () => {
    expect(SOUNDS.goal).toBeTruthy();
    expect(SOUNDS.capture).toBeTruthy();
  });

  it('raises goal/skill/capture together under level-up', () => {
    expect(soundGain('goal')).toBeGreaterThanOrEqual(0.94);
    expect(soundGain('skill-point')).toBe(soundGain('goal'));
    expect(soundGain('capture')).toBe(soundGain('goal'));
    expect(soundGain('level-up')).toBeGreaterThan(soundGain('goal'));
  });
});
