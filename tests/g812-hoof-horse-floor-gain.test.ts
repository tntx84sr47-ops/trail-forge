/**
 * G812: hoof / horse floor presence raise (keep hoof under step + horse).
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G812 hoof / horse floor presence gain', () => {
  it('keeps hoof and horse cues in the bank', () => {
    expect(SOUNDS['hoof-grass']).toBeTruthy();
    expect(SOUNDS['horse-dash']).toBeTruthy();
  });

  it('raises hoof under step and living-mount specials, horse floor above hoof', () => {
    expect(soundGain('hoof-grass')).toBeGreaterThanOrEqual(0.86);
    expect(soundGain('step-grass')).toBeGreaterThan(soundGain('hoof-grass'));
    expect(soundGain('horse-feed')).toBeGreaterThan(soundGain('hoof-grass'));
    expect(soundGain('horse-dash')).toBeGreaterThan(soundGain('hoof-grass'));
  });
});
