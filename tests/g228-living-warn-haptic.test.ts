/**
 * G228: living-mount warn edge haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import type { HapticReason } from '../client/src/feel/haptics';

describe('G228 living warn haptic', () => {
  it('registers the horse haptic reason', () => {
    const src = readFileSync('client/src/feel/haptics.ts', 'utf8');
    expect(src).toMatch(/'horse'/);
    expect(src).toMatch(/horse:\s*\[8,\s*50,\s*12\]/);
    const reason: HapticReason = 'horse';
    expect(reason).toBe('horse');
  });

  it('pulses horse haptic with living warn snort in Sfx', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/livingWarnSound/);
    expect(src).toMatch(/haptics\.pulse\('horse'\)/);
  });
});
