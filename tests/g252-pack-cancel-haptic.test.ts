/**
 * G252: pack cancel toast haptic (extends G251 haul toast set).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G252 pack cancel haptic', () => {
  it('includes toast.pack_cancelled in the pack haptic toast set', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.pack_cancelled/);
    expect(src).toMatch(
      /ev\.key==='toast\.pack_loaded'[\s\S]*?toast\.pack_cancelled[\s\S]*?haptics\.pulse\('pack'\)/,
    );
  });
});
