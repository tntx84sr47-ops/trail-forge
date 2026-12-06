/**
 * G367: farm plant/ready/harvest toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G367 farm toast haptic', () => {
  it('pulses craft haptic on farm plant/ready/harvest toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.farm_plant/);
    expect(src).toMatch(/toast\.farm_ready/);
    expect(src).toMatch(/toast\.farm_harvest/);
    expect(src).toMatch(
      /toast\.farm_plant[\s\S]*?toast\.farm_ready[\s\S]*?toast\.farm_harvest[\s\S]*?haptics\.pulse\('craft'\)/,
    );
  });
});
