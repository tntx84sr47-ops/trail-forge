/**
 * G374: village raid/war toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G374 village raid toast haptic', () => {
  it('pulses liveops haptic on village raid/war toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.village_raid/);
    expect(src).toMatch(/toast\.village_war/);
    expect(src).toMatch(
      /toast\.village_raid[\s\S]*?toast\.village_war[\s\S]*?haptics\.pulse\('liveops'\)/,
    );
  });
});
