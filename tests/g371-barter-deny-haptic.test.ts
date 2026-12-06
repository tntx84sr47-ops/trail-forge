/**
 * G371: barter deny / cant_place / labor_low toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G371 barter deny toast haptic', () => {
  it('pulses hit haptic on barter/cant_place/labor_low toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.barter_unfair/);
    expect(src).toMatch(/toast\.cant_place/);
    expect(src).toMatch(/toast\.labor_low/);
    expect(src).toMatch(
      /toast\.barter_unfair[\s\S]*?toast\.cant_place[\s\S]*?toast\.labor_low[\s\S]*?haptics\.pulse\('hit'\)/,
    );
  });
});
