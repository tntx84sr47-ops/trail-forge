/**
 * G314: UI chrome click/open/close/tab presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G314 UI chrome presence gain', () => {
  it('keeps UI chrome cues in the bank', () => {
    expect(SOUNDS['ui-click']).toBeTruthy();
    expect(SOUNDS['ui-open']).toBeTruthy();
    expect(SOUNDS['ui-close']).toBeTruthy();
    expect(SOUNDS['ui-tab']).toBeTruthy();
  });

  it('raises chrome above toast floor but keeps ui-error on top', () => {
    expect(soundGain('ui-click')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('ui-open')).toBe(soundGain('ui-click'));
    expect(soundGain('ui-close')).toBe(soundGain('ui-click'));
    expect(soundGain('ui-tab')).toBe(soundGain('ui-click'));
    expect(soundGain('ui-click')).toBeGreaterThan(soundGain('ui-toast'));
    // G497: chrome matches ui-error tier
    expect(soundGain('ui-error')).toBe(soundGain('ui-click'));
  });
});
