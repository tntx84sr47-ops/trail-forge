/**
 * G802: default toast / untagged SFX floor raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G802 ui-toast floor presence gain', () => {
  it('keeps ui-toast in the bank', () => {
    expect(SOUNDS['ui-toast']).toBeTruthy();
  });

  it('raises the default SFX floor under the compressor', () => {
    expect(soundGain('ui-toast')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('ui-error')).toBeGreaterThan(soundGain('ui-toast'));
    expect(soundGain('tele-circle')).toBeGreaterThan(soundGain('ui-toast'));
    expect(soundGain('thunder')).toBeLessThan(soundGain('ui-toast'));
  });
});
