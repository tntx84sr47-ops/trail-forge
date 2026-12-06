/**
 * G281: tree-fall presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G281 tree-fall presence gain', () => {
  it('keeps tree-fall in the bank', () => {
    expect(SOUNDS['tree-fall']).toBeTruthy();
  });

  it('raises tree-fall above the default toast floor', () => {
    expect(soundGain('tree-fall')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('tree-fall')).toBe(soundGain('craft'));
    expect(soundGain('tree-fall')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
