/**
 * G409: market order toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G409 order toast haptic', () => {
  it('pulses pack on order progress and hit on order deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.order_placed/);
    expect(src).toMatch(/toast\.order_closed['"]\)\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.order_stale['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
