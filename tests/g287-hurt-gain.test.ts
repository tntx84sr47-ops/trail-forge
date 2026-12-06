/**
 * G287: player hurt presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G287 hurt presence gain', () => {
  it('keeps hurt in the bank', () => {
    expect(SOUNDS.hurt).toBeTruthy();
  });

  it('raises hurt above the default toast floor', () => {
    expect(soundGain('hurt')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('hurt')).toBe(soundGain('craft'));
    expect(soundGain('hurt')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
