/**
 * G407: dialog diplomacy / quest toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G407 dialog toast haptic', () => {
  it('pulses pack/hit/liveops on dialog diplomacy toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.dialog_peace/);
    expect(src).toMatch(/toast\.dialog_elder['"]\)\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.dialog_war_block['"]\)\)haptics\.pulse\('hit'\)/);
    expect(src).toMatch(/toast\.dialog_war['"]\)haptics\.pulse\('liveops'\)/);
  });
});
