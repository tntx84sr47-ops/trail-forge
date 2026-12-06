/**
 * G346: travel_open toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G346 travel_open toast haptic', () => {
  it('pulses pack haptic on toast.travel_open', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.travel_open/);
    expect(src).toMatch(
      /toast\.travel_arrived[\s\S]*?toast\.travel_open[\s\S]*?haptics\.pulse\('pack'\)/,
    );
  });
});
