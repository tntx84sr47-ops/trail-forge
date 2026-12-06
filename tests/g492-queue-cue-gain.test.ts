/**
 * G492: craft queue cue presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G492 queue cue presence gain', () => {
  it('keeps queue cues in the bank', () => {
    expect(SOUNDS['queue-full']).toBeTruthy();
    expect(SOUNDS['queue-cancel']).toBeTruthy();
  });

  it('raises queue cues to jump tier', () => {
    expect(soundGain('queue-full')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('queue-cancel')).toBe(soundGain('queue-full'));
    expect(soundGain('queue-empty')).toBe(soundGain('queue-full'));
  });
});
