/**
 * G460: bed cicadas presence above bed-night floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G460 bed-cicadas presence gain', () => {
  it('keeps bed-cicadas in the bank', () => {
    expect(SOUNDS['bed-cicadas']).toBeTruthy();
  });

  it('raises cicadas above bed-night floor', () => {
    expect(soundGain('bed-cicadas')).toBeGreaterThanOrEqual(0.72);
    expect(soundGain('bed-cicadas')).toBeGreaterThan(soundGain('bed-night'));
  });
});
