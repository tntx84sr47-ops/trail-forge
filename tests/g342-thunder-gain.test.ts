/**
 * G342: thunder sting presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G342 thunder presence gain', () => {
  it('keeps thunder in the bank', () => {
    expect(SOUNDS.thunder).toBeTruthy();
  });

  it('raises thunder under compressor but keeps it below splash', () => {
    expect(soundGain('thunder')).toBeGreaterThanOrEqual(0.35);
    expect(soundGain('thunder')).toBeLessThan(soundGain('splash'));
    expect(soundGain('thunder')).toBeGreaterThan(soundGain('low-hp-heartbeat'));
  });
});
