/**
 * G521: thunder sting presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G521 thunder presence gain', () => {
  it('keeps thunder in the bank', () => {
    expect(SOUNDS.thunder).toBeTruthy();
  });

  it('raises thunder while staying under action sting floor', () => {
    expect(soundGain('thunder')).toBeGreaterThanOrEqual(0.46);
    expect(soundGain('thunder')).toBeLessThan(soundGain('ui-toast'));
    expect(soundGain('thunder')).toBeGreaterThan(soundGain('low-hp-heartbeat'));
  });
});
