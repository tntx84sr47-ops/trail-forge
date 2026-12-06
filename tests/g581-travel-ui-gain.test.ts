/**
 * G581: travel / ui-error / ui chrome presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G581 travel / ui presence gain', () => {
  it('keeps travel and ui-error in the bank', () => {
    expect(SOUNDS.travel).toBeTruthy();
    expect(SOUNDS['ui-error']).toBeTruthy();
  });

  it('raises travel/ui to goal/chrome tier', () => {
    expect(soundGain('travel')).toBe(soundGain('goal'));
    expect(soundGain('ui-error')).toBe(soundGain('goal'));
    expect(soundGain('ui-click')).toBe(soundGain('ui-error'));
    expect(soundGain('ui-open')).toBe(soundGain('ui-click'));
  });
});
