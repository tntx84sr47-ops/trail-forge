/**
 * G822: splash / jump / land / queue motion presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G822 motion SFX presence gain', () => {
  it('keeps motion cues in the bank', () => {
    expect(SOUNDS.splash).toBeTruthy();
    expect(SOUNDS.jump).toBeTruthy();
    expect(SOUNDS['queue-full']).toBeTruthy();
  });

  it('raises motion tier together under craft', () => {
    expect(soundGain('splash')).toBeGreaterThanOrEqual(0.96);
    expect(soundGain('water-exit')).toBe(soundGain('splash'));
    expect(soundGain('jump')).toBe(soundGain('splash'));
    expect(soundGain('land-hard')).toBe(soundGain('jump'));
    expect(soundGain('land-soft')).toBe(soundGain('jump'));
    expect(soundGain('swim')).toBe(soundGain('jump'));
    expect(soundGain('queue-full')).toBe(soundGain('jump'));
    expect(soundGain('craft')).toBeGreaterThan(soundGain('jump'));
  });
});
