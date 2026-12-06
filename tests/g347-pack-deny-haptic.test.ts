/**
 * G347: pack already/none/far/ready toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G347 pack deny/ready toast haptic', () => {
  it('pulses pack haptic on pack_already / pack_none / pack_far / pack_ready', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.pack_already/);
    expect(src).toMatch(/toast\.pack_none/);
    expect(src).toMatch(/toast\.pack_far/);
    expect(src).toMatch(/toast\.pack_ready/);
    expect(src).toMatch(
      /toast\.pack_already[\s\S]*?toast\.pack_none[\s\S]*?toast\.pack_far[\s\S]*?toast\.pack_ready[\s\S]*?haptics\.pulse\('pack'\)/,
    );
  });
});
