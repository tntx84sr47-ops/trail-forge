/**
 * G280: craft complete presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G280 craft presence gain', () => {
  it('keeps craft in the bank', () => {
    expect(SOUNDS.craft).toBeTruthy();
  });

  it('raises craft above the default toast floor', () => {
    expect(soundGain('craft')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('craft')).toBe(soundGain('capture'));
    expect(soundGain('craft')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
