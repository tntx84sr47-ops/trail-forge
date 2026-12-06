/**
 * G497: UI chrome click presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G497 ui chrome presence gain', () => {
  it('keeps ui chrome cues in the bank', () => {
    expect(SOUNDS['ui-click']).toBeTruthy();
  });

  it('raises ui chrome to error tier floor', () => {
    expect(soundGain('ui-click')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('ui-open')).toBe(soundGain('ui-click'));
    expect(soundGain('ui-click')).toBe(soundGain('ui-error'));
  });
});
