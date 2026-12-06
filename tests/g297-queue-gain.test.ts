/**
 * G297: craft queue cue presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G297 queue presence gain', () => {
  it('keeps queue cues in the bank', () => {
    expect(SOUNDS['queue-full']).toBeTruthy();
    expect(SOUNDS['queue-cancel']).toBeTruthy();
    expect(SOUNDS['queue-empty']).toBeTruthy();
  });

  it('raises queue cues above the default toast floor', () => {
    expect(soundGain('queue-full')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('queue-cancel')).toBe(soundGain('queue-full'));
    expect(soundGain('queue-empty')).toBe(soundGain('queue-full'));
    expect(soundGain('queue-full')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
