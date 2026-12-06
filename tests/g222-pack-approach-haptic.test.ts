/**
 * G222: pack approach haptic reason + Sfx wiring.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import type { HapticReason } from '../client/src/feel/haptics';

describe('G222 pack approach haptic', () => {
  it('registers the pack haptic reason', () => {
    const src = readFileSync('client/src/feel/haptics.ts', 'utf8');
    expect(src).toMatch(/'pack'/);
    expect(src).toMatch(/pack:\s*\[10,\s*40,\s*14\]/);
    const reason: HapticReason = 'pack';
    expect(reason).toBe('pack');
  });

  it('pulses pack haptic alongside approach stings in Sfx', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/packApproachSound/);
    expect(src).toMatch(/haptics\.pulse\('pack'\)/);
  });
});
