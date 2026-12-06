/**
 * G610: wetland / threat fauna presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G610 wetland / threat fauna presence gain', () => {
  it('keeps wetland and threat fauna in the bank', () => {
    expect(SOUNDS['animal-frog']).toBeTruthy();
    expect(SOUNDS['animal-wolf']).toBeTruthy();
  });

  it('raises wetland above forest and threat above wetland', () => {
    expect(soundGain('animal-frog')).toBeGreaterThanOrEqual(0.8);
    expect(soundGain('animal-osprey')).toBe(soundGain('animal-frog'));
    expect(soundGain('animal-frog')).toBeGreaterThan(soundGain('animal-deer'));
    expect(soundGain('animal-fear')).toBeGreaterThan(soundGain('animal-frog'));
    expect(soundGain('animal-wolf')).toBe(soundGain('animal-fear'));
  });
});
