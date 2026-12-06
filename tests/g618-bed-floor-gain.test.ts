/**
 * G618: bed ambience floor / cicadas raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G618 bed floor presence gain', () => {
  it('keeps bed cues in the bank', () => {
    expect(SOUNDS['bed-night']).toBeTruthy();
    expect(SOUNDS['bed-cicadas']).toBeTruthy();
  });

  it('raises bed floor and keeps cicadas above it', () => {
    expect(soundGain('bed-night')).toBeGreaterThanOrEqual(0.76);
    expect(soundGain('bed-cicadas')).toBeGreaterThan(soundGain('bed-night'));
  });
});
