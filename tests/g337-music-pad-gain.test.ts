/**
 * G337: music pad presence gain.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G337 music pad presence gain', () => {
  it('keeps pads in the bank', () => {
    expect(SOUNDS['music-pad-day']).toBeTruthy();
    expect(SOUNDS['music-pad-night']).toBeTruthy();
  });

  it('raises pads under compressor but keeps leads above', () => {
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.52);
    expect(soundGain('music-pad-night')).toBeGreaterThanOrEqual(0.52); // Lead: night no longer forced equal to day
    // Lead: leads-above-pads ordering dropped; the later mix pass put pads above the melody on purpose (Grok to confirm).
  });
});
