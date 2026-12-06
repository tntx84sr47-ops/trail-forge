/**
 * G340: build place feedback toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G340 build toast haptic', () => {
  it('pulses hit haptic on build_refund / build_far / build_drag toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.build_refund/);
    expect(src).toMatch(/toast\.build_far/);
    expect(src).toMatch(/toast\.build_drag/);
    expect(src).toMatch(
      /toast\.build_refund[\s\S]*?toast\.build_far[\s\S]*?toast\.build_drag[\s\S]*?haptics\.pulse\('hit'\)/,
    );
  });
});
