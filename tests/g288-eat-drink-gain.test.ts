/**
 * G288: eat / drink presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G288 eat / drink presence gain', () => {
  it('keeps eat and drink in the bank', () => {
    expect(SOUNDS.eat).toBeTruthy();
    expect(SOUNDS.drink).toBeTruthy();
  });

  it('raises eat/drink above the default toast floor', () => {
    expect(soundGain('eat')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('drink')).toBe(soundGain('eat'));
    expect(soundGain('eat')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
