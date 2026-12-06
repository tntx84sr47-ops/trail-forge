/**
 * G305: gather hit wood/stone/metal presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G305 hit presence gain', () => {
  it('keeps hit-wood/stone/metal in the bank', () => {
    expect(SOUNDS['hit-wood']).toBeTruthy();
    expect(SOUNDS['hit-stone']).toBeTruthy();
    expect(SOUNDS['hit-metal']).toBeTruthy();
  });

  it('raises hit materials above the default toast floor', () => {
    expect(soundGain('hit-wood')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('hit-stone')).toBe(soundGain('hit-wood'));
    expect(soundGain('hit-metal')).toBe(soundGain('hit-wood'));
    expect(soundGain('hit-wood')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
