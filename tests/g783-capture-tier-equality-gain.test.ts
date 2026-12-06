/**
 * G783: restore capture/goal equality after G762 (craft/travel/ui + fanfare above).
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G783 capture tier equality presence gain', () => {
  it('keeps craft/goal/level-up in the bank', () => {
    expect(SOUNDS.craft).toBeTruthy();
    expect(SOUNDS.goal).toBeTruthy();
    expect(SOUNDS['level-up']).toBeTruthy();
  });

  it('keeps craft/travel/ui on capture/goal with fanfare above', () => {
    expect(soundGain('craft')).toBe(soundGain('capture'));
    expect(soundGain('travel')).toBe(soundGain('goal'));
    expect(soundGain('ui-error')).toBe(soundGain('goal'));
    expect(soundGain('ui-click')).toBe(soundGain('ui-error'));
    expect(soundGain('level-up')).toBeGreaterThan(soundGain('goal'));
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('build'));
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('craft'));
  });
});
