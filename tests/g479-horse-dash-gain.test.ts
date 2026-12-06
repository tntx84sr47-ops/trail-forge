/**
 * G479: horse dash whoosh presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G479 horse-dash presence gain', () => {
  it('keeps horse-dash in the bank', () => {
    expect(SOUNDS['horse-dash']).toBeTruthy();
  });

  it('raises dash above mount thud tier', () => {
    expect(soundGain('horse-dash')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('horse-dash')).toBeGreaterThan(soundGain('horse-mount'));
  });
});
