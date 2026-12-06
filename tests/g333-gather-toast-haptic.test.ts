/**
 * G333: gather toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G333 gather toast haptic', () => {
  it('pulses hit haptic on gathered / gather_cleared toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.gathered/);
    expect(src).toMatch(/toast\.gather_cleared/);
    expect(src).toMatch(
      /toast\.gathered[\s\S]*?toast\.gather_cleared[\s\S]*?haptics\.pulse\('hit'\)/,
    );
  });
});
