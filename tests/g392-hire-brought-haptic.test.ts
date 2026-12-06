/**
 * G392: hire brought loot toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G392 hire_brought toast haptic', () => {
  it('pulses capture haptic on toast.hire_brought', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.hire_brought/);
    expect(src).toMatch(/toast\.hire_brought['"]\)haptics\.pulse\('capture'\)/);
  });
});
