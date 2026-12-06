/**
 * G472: station craft cue presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G472 craft station presence gain', () => {
  it('keeps station craft cues in the bank', () => {
    expect(SOUNDS['craft-workbench']).toBeTruthy();
  });

  it('raises station crafts to craft complete tier', () => {
    expect(soundGain('craft-workbench')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('craft-workbench')).toBe(soundGain('craft'));
    expect(soundGain('craft-campfire')).toBe(soundGain('craft-workbench'));
  });
});
