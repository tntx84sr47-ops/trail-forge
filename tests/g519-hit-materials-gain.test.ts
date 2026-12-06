/**
 * G519: gather hit materials presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G519 hit materials presence gain', () => {
  it('keeps hit materials in the bank', () => {
    expect(SOUNDS['hit-wood']).toBeTruthy();
    expect(SOUNDS['hit-grass']).toBeTruthy();
  });

  it('raises hard hits and keeps soft hits above them', () => {
    expect(soundGain('hit-wood')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('hit-stone')).toBe(soundGain('hit-wood'));
    expect(soundGain('hit-metal')).toBe(soundGain('hit-wood'));
    expect(soundGain('hit-grass')).toBeGreaterThan(soundGain('hit-wood'));
    expect(soundGain('hit-water')).toBe(soundGain('hit-grass'));
  });
});
