/**
 * G708: thunder / heartbeat presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G708 thunder / heartbeat presence gain', () => {
  it('keeps thunder and heartbeat in the bank', () => {
    expect(SOUNDS.thunder).toBeTruthy();
    expect(SOUNDS['low-hp-heartbeat']).toBeTruthy();
  });

  it('raises both while keeping heartbeat under thunder under toast', () => {
    expect(soundGain('thunder')).toBeGreaterThanOrEqual(0.64);
    expect(soundGain('low-hp-heartbeat')).toBeGreaterThanOrEqual(0.56);
    expect(soundGain('low-hp-heartbeat')).toBeLessThan(soundGain('thunder'));
    expect(soundGain('thunder')).toBeLessThan(soundGain('ui-toast'));
  });
});
