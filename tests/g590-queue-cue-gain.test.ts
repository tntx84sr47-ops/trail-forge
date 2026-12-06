/**
 * G590: craft queue cue presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G590 queue cue presence gain', () => {
  it('keeps queue cues in the bank', () => {
    expect(SOUNDS['queue-full']).toBeTruthy();
  });

  it('raises queue cues to jump tier', () => {
    expect(soundGain('queue-full')).toBeGreaterThanOrEqual(0.94);
    expect(soundGain('queue-cancel')).toBe(soundGain('queue-full'));
    expect(soundGain('queue-empty')).toBe(soundGain('queue-full'));
    expect(soundGain('queue-full')).toBe(soundGain('jump'));
  });
});
