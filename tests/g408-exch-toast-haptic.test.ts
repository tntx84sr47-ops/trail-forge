/**
 * G408: player exchange toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G408 exch toast haptic', () => {
  it('pulses pack on exch progress and hit on exch deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.exch_opened/);
    expect(src).toMatch(/toast\.exch_changed['"]\)\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.exch_cancelled['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
