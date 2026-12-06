/**
 * G670: generic animal-* floor raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G670 animal floor presence gain', () => {
  it('keeps fauna cues in the bank', () => {
    expect(SOUNDS['animal-small']).toBeTruthy();
    expect(SOUNDS['animal-deer']).toBeTruthy();
  });

  it('keeps named fauna above the raised floor', () => {
    expect(soundGain('animal-small')).toBeGreaterThanOrEqual(0.78);
    expect(soundGain('animal-deer')).toBeGreaterThan(soundGain('animal-small'));
  });
});
