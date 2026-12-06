/**
 * G251: pack load/deliver toast haptic in Sfx.handle.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G251 pack toast haptic', () => {
  it('pulses pack haptic on load / deliver / sold toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.pack_loaded/);
    expect(src).toMatch(/toast\.pack_delivered/);
    expect(src).toMatch(/toast\.pack_sold/);
    expect(src).toMatch(
      /ev\.type==='toast'&&\(ev\.key==='toast\.pack_loaded'[\s\S]*?haptics\.pulse\('pack'\)/,
    );
  });
});
