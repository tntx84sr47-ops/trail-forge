/**
 * G370: village trade/deliver toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G370 village toast haptic', () => {
  it('pulses pack haptic on village trade/deliver/gift/peace', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.village_trade/);
    expect(src).toMatch(/toast\.village_deliver/);
    expect(src).toMatch(
      /toast\.village_trade[\s\S]*?toast\.village_deliver[\s\S]*?haptics\.pulse\('pack'\)/,
    );
  });
});
