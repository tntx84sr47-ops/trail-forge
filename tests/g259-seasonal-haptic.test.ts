/**
 * G259: seasonal liveops toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import type { HapticReason } from '../client/src/feel/haptics';

describe('G259 seasonal liveops haptic', () => {
  it('registers the liveops haptic reason', () => {
    const src = readFileSync('client/src/feel/haptics.ts', 'utf8');
    expect(src).toMatch(/'liveops'/);
    expect(src).toMatch(/liveops:\s*\[10,\s*35,\s*10\]/);
    const reason: HapticReason = 'liveops';
    expect(reason).toBe('liveops');
  });

  it('pulses liveops haptic on toast.seasonal in Sfx', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.seasonal/);
    expect(src).toMatch(/haptics\.pulse\('liveops'\)/);
  });
});
