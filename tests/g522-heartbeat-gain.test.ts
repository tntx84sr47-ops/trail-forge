/**
 * G522: low-HP heartbeat presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G522 low-hp-heartbeat presence gain', () => {
  it('keeps heartbeat in the bank', () => {
    expect(SOUNDS['low-hp-heartbeat']).toBeTruthy();
  });

  it('raises heartbeat while staying soft under thunder', () => {
    expect(soundGain('low-hp-heartbeat')).toBeGreaterThanOrEqual(0.38);
    expect(soundGain('low-hp-heartbeat')).toBeLessThan(soundGain('thunder'));
  });
});
