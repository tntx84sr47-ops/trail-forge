/**
 * G418: work-order toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G418 wo toast haptic', () => {
  it('pulses pack on wo progress and hit on wo deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.wo_posted/);
    expect(src).toMatch(/toast\.wo_grade['"]\)\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.wo_limit['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
