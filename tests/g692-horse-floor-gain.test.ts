/**
 * G692: generic horse-* floor presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G692 horse floor presence gain', () => {
  it('keeps horse-dash above the raised floor', () => {
    expect(SOUNDS['horse-dash']).toBeTruthy();
    expect(soundGain('horse-dash')).toBeGreaterThanOrEqual(0.8);
    expect(soundGain('horse-dash')).toBeGreaterThan(soundGain('hoof-grass'));
  });
});
