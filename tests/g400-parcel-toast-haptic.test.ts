/**
 * G400: parcel toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G400 parcel toast haptic', () => {
  it('pulses pack haptic on parcel send/got/full/wait toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.parcel_sent/);
    expect(src).toMatch(/toast\.parcel_waiting/);
    expect(src).toMatch(
      /toast\.parcel_sent[\s\S]*?toast\.parcel_waiting['"]\)\)haptics\.pulse\('pack'\)/,
    );
  });
});
