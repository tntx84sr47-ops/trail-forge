/**
 * G429: pack lost/stolen/deny leftover haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G429 pack leftover haptic', () => {
  it('pulses pack on lost/stolen and hit on pack deny leftovers', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.pack_lost/);
    expect(src).toMatch(/toast\.pack_stolen['"]\)\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.pack_steal_family['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
