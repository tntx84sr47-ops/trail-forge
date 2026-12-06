/**
 * G411: tool wear / upgrade toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G411 tool toast haptic', () => {
  it('pulses hit on tool wear and craft on upgrade', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.tool_broke/);
    expect(src).toMatch(/toast\.tool_max['"]\)\)haptics\.pulse\('hit'\)/);
    expect(src).toMatch(/toast\.tool_upgraded['"]\)haptics\.pulse\('craft'\)/);
  });
});
