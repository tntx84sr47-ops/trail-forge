/**
 * G249: dash-edge horse haptic alongside horse-dash whoosh.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G249 dash haptic', () => {
  it('pulses horse haptic when dashT arms in Sfx', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(
      /dashT>0&&this\.previousDashT<=0\)\{[^}]*haptics\.pulse\('horse'\)/,
    );
    expect(src).toMatch(/horse-dash/);
  });
});
