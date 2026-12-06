/**
 * G274: quest-done / skill-up toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G274 quest / skill toast haptic', () => {
  it('pulses level haptic on quest done and skill-up toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.dialog_quest_done/);
    expect(src).toMatch(/toast\.skill_up/);
    expect(src).toMatch(
      /toast\.dialog_quest_done[\s\S]*?toast\.skill_up[\s\S]*?haptics\.pulse\('level'\)/,
    );
  });
});
