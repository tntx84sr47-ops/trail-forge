/**
 * G345: low-HP heartbeat presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G345 low-HP heartbeat presence gain', () => {
  it('keeps low-hp-heartbeat in the bank', () => {
    expect(SOUNDS['low-hp-heartbeat']).toBeTruthy();
  });

  it('raises heartbeat softly under compressor', () => {
    expect(soundGain('low-hp-heartbeat')).toBeGreaterThanOrEqual(0.26);
    expect(soundGain('low-hp-heartbeat')).toBeLessThan(soundGain('thunder'));
    expect(soundGain('low-hp-heartbeat')).toBeLessThan(soundGain('hurt'));
  });
});
