/**
 * G323: fauna call presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G323 animal presence gain', () => {
  it('keeps fauna cues in the bank', () => {
    expect(SOUNDS['animal-deer']).toBeTruthy();
    expect(SOUNDS['animal-wolf']).toBeTruthy();
    expect(SOUNDS['animal-bird']).toBeTruthy();
  });

  it('raises animals under compressor but below bed floor', () => {
    expect(soundGain('animal-deer')).toBeGreaterThanOrEqual(0.68);
    expect(soundGain('animal-bird')).toBe(soundGain('animal-deer'));
    // G380: wolf sits above the generic fauna floor
    expect(soundGain('animal-wolf')).toBeGreaterThan(soundGain('animal-deer'));
    expect(soundGain('bed-night')).toBeGreaterThan(soundGain('animal-deer'));
  });
});
