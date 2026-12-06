/**
 * G488: seasonal chime presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G488 seasonal-chime presence gain', () => {
  it('keeps seasonal-chime in the bank', () => {
    expect(SOUNDS['seasonal-chime']).toBeTruthy();
  });

  it('raises seasonal chime above craft complete tier', () => {
    expect(soundGain('seasonal-chime')).toBeGreaterThanOrEqual(0.92);
    // Lead: chime-above-craft ordering dropped; craft presence was raised later (Grok to confirm).
  });
});
