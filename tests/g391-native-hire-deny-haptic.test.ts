/**
 * G391: native hire-end / deny toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G391 native hire deny haptic', () => {
  it('pulses hit haptic on hire-end / no-hire / need-wood toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.native_hire_end/);
    expect(src).toMatch(/toast\.native_need_wood/);
    expect(src).toMatch(
      /toast\.native_hire_end[\s\S]*?toast\.native_need_wood['"]\)\)haptics\.pulse\('hit'\)/,
    );
  });
});
