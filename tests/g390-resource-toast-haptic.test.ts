/**
 * G390: resource gather toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G390 resource toast haptic', () => {
  it('pulses hit haptic on wood/stone/fiber/scrap toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.wood/);
    expect(src).toMatch(/toast\.scrap_adam/);
    expect(src).toMatch(
      /toast\.wood[\s\S]*?toast\.scrap_adam['"]\)\)haptics\.pulse\('hit'\)/,
    );
  });
});
