/**
 * G561: horse dash / living-mount / greet presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G561 horse-dash presence gain', () => {
  it('keeps horse-dash in the bank', () => {
    expect(SOUNDS['horse-dash']).toBeTruthy();
  });

  it('raises dash with mount/care/greet partners', () => {
    expect(soundGain('horse-dash')).toBeGreaterThanOrEqual(0.94);
    expect(soundGain('horse-dash')).toBe(soundGain('horse-mount'));
    expect(soundGain('horse-feed')).toBe(soundGain('horse-dash'));
    expect(soundGain('npc-greet')).toBe(soundGain('horse-dash'));
  });
});
