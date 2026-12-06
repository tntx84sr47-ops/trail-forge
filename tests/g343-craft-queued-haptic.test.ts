/**
 * G343: craft queued toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G343 craft queued toast haptic', () => {
  it('pulses craft haptic on toast.craft_queued', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.craft_queued/);
    expect(src).toMatch(/toast\.craft_queued['"]\)haptics\.pulse\('craft'\)/);
  });
});
