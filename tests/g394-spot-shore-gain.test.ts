/**
 * G394: shore spot ambience presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G394 spot-shore presence gain', () => {
  it('keeps spot-shore in the bank', () => {
    expect(SOUNDS['spot-shore']).toBeTruthy();
  });

  it('raises shore spot above generic diegetic spots', () => {
    expect(soundGain('spot-shore')).toBeGreaterThanOrEqual(0.7);
    // G404: fire shares the elevated campfire/shore tier
    expect(soundGain('spot-shore')).toBe(soundGain('spot-fire'));
    expect(soundGain('spot-shore')).toBeLessThanOrEqual(soundGain('spot-village'));
  });
});
