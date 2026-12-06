/**
 * G276: level-up presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G276 level-up presence gain', () => {
  it('keeps level-up in the bank', () => {
    expect(SOUNDS['level-up']).toBeTruthy();
  });

  it('raises level-up above goal / toast floor', () => {
    expect(soundGain('level-up')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('level-up')).toBeGreaterThan(soundGain('goal'));
    expect(soundGain('level-up')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
