/**
 * G580: eat / door / pack-cancel presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G580 eat / door presence gain', () => {
  it('keeps eat and door in the bank', () => {
    expect(SOUNDS.eat).toBeTruthy();
    expect(SOUNDS['door-open']).toBeTruthy();
  });

  it('raises eat/door/pack-cancel to craft tier', () => {
    expect(soundGain('eat')).toBe(soundGain('craft'));
    expect(soundGain('drink')).toBe(soundGain('eat'));
    expect(soundGain('door-open')).toBe(soundGain('craft'));
    expect(soundGain('pack-cancel')).toBe(soundGain('eat'));
  });
});
