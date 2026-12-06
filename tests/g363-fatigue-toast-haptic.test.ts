/**
 * G363: fatigue toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G363 fatigue toast haptic', () => {
  it('pulses hit haptic on fatigue / fatigue_rest toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.fatigue/);
    expect(src).toMatch(/toast\.fatigue_rest/);
    expect(src).toMatch(
      /toast\.fatigue[\s\S]*?toast\.fatigue_rest[\s\S]*?haptics\.pulse\('hit'\)/,
    );
  });
});
