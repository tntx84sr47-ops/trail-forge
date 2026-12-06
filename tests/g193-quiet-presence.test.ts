import { describe, it, expect } from 'vitest';
import { QUIET_SOFT_CAP, quietTargetMaster } from '../client/src/audio/quiet-cap.ts';
import { soundGain } from '../client/src/audio/bank.ts';
import { DEFAULT_MIX } from '../client/src/audio/mix.ts';

describe('G193 quiet-hours / mix presence pass 2', () => {
  it('quiet soft-cap stays audible but below full master', () => {
    expect(QUIET_SOFT_CAP).toBeGreaterThanOrEqual(0.55);
    expect(QUIET_SOFT_CAP).toBeLessThan(1);
    expect(quietTargetMaster({ master: 1, muted: false, quiet: true })).toBe(QUIET_SOFT_CAP);
    expect(quietTargetMaster({ master: 0.3, muted: false, quiet: true })).toBe(0.3);
    expect(quietTargetMaster({ master: 1, muted: true, quiet: true })).toBe(0);
    expect(quietTargetMaster({ master: 1, muted: false, quiet: false })).toBe(1);
  });

  it('pads/spots/beds stay present under the compressor', () => {
    expect(soundGain('music-pad-day')).toBeGreaterThanOrEqual(0.45);
    expect(soundGain('spot-fire')).toBeGreaterThanOrEqual(0.55);
    expect(soundGain('spot-shore')).toBeGreaterThanOrEqual(0.55);
    expect(soundGain('hoof-grass')).toBeGreaterThanOrEqual(0.6);
    expect(DEFAULT_MIX.music).toBe(1);
    expect(DEFAULT_MIX.ambience).toBe(1);
  });
});
