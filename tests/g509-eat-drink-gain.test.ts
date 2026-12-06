/**
 * G509: eat / drink presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G509 eat / drink presence gain', () => {
  it('keeps eat and drink in the bank', () => {
    expect(SOUNDS.eat).toBeTruthy();
    expect(SOUNDS.drink).toBeTruthy();
  });

  it('raises eat/drink to craft tier', () => {
    expect(soundGain('eat')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('drink')).toBe(soundGain('eat'));
    expect(soundGain('eat')).toBe(soundGain('craft'));
  });
});
