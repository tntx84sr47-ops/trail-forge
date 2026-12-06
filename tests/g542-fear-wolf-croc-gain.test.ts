/**
 * G542: fear / wolf / crocodile presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G542 fear / wolf / croc presence gain', () => {
  it('keeps threat fauna in the bank', () => {
    expect(SOUNDS['animal-fear']).toBeTruthy();
    expect(SOUNDS['animal-wolf']).toBeTruthy();
    expect(SOUNDS['animal-crocodile']).toBeTruthy();
  });

  it('raises threat fauna above deer tier', () => {
    expect(soundGain('animal-fear')).toBeGreaterThanOrEqual(0.8);
    expect(soundGain('animal-wolf')).toBe(soundGain('animal-fear'));
    expect(soundGain('animal-crocodile')).toBe(soundGain('animal-fear'));
    expect(soundGain('animal-fear')).toBeGreaterThan(soundGain('animal-deer'));
  });
});
