/**
 * G327: travel arrived toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G327 travel arrived toast haptic', () => {
  it('pulses pack haptic on toast.travel_arrived', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.travel_arrived/);
    expect(src).toMatch(
      /toast\.travel_arrived[\s\S]{0,120}?haptics\.pulse\('pack'\)/,
    );
  });
});
