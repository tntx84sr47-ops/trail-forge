/**
 * G402: job board toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G402 job toast haptic', () => {
  it('pulses pack on job progress and hit on job deny toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.job_claimed/);
    expect(src).toMatch(/toast\.job_cancelled['"]\)\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.job_stale['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
