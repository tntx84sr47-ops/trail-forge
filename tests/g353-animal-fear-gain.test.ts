/**
 * G353: animal-fear presence above fauna floor.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G353 animal-fear presence gain', () => {
  it('keeps animal-fear in the bank', () => {
    expect(SOUNDS['animal-fear']).toBeTruthy();
  });

  it('raises fear call above fauna floor', () => {
    expect(soundGain('animal-fear')).toBeGreaterThanOrEqual(0.75);
    expect(soundGain('animal-fear')).toBeGreaterThan(soundGain('animal-deer'));
  });
});
