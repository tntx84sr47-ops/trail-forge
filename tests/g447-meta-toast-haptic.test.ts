/**
 * G447: meta / parental / chat toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G447 meta toast haptic', () => {
  it('pulses level on meta progress and hit on parental/chat deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.landmark_near['"]\)\)haptics\.pulse\('level'\)/);
    expect(src).toMatch(/toast\.break_time['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
