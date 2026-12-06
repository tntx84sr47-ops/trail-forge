/**
 * G307: craft station cue presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G307 craft station presence gain', () => {
  it('keeps station craft cues in the bank', () => {
    expect(SOUNDS['craft-workbench']).toBeTruthy();
    expect(SOUNDS['craft-furnace']).toBeTruthy();
    expect(SOUNDS['craft-campfire']).toBeTruthy();
  });

  it('raises station crafts above the default toast floor', () => {
    expect(soundGain('craft-workbench')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('craft-furnace')).toBe(soundGain('craft-workbench'));
    expect(soundGain('craft-campfire')).toBe(soundGain('craft-workbench'));
    expect(soundGain('craft-workbench')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
