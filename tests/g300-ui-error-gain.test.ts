/**
 * G300: ui-error presence gain (milestone Phase D slice).
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G300 ui-error presence gain', () => {
  it('keeps ui-error in the bank', () => {
    expect(SOUNDS['ui-error']).toBeTruthy();
  });

  it('raises ui-error above generic ui-toast', () => {
    expect(soundGain('ui-error')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('ui-error')).toBeGreaterThan(soundGain('ui-toast'));
    expect(soundGain('ui-error')).toBe(soundGain('goal'));
  });
});
