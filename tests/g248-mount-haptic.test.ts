/**
 * G248: mount-edge horse haptic alongside mount/snort audio.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G248 mount haptic', () => {
  it('pulses horse haptic on the mount edge in Sfx', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(
      /mounted&&!this\.previousMounted\)\{[^}]*haptics\.pulse\('horse'\)/,
    );
    expect(src).toMatch(/horse-mount/);
    expect(src).toMatch(/horse-snort/);
  });
});
