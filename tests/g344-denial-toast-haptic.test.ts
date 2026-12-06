/**
 * G344: denial toast haptic (bag/need/locked/craft blocks).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G344 denial toast haptic', () => {
  it('pulses hit haptic on bag_full / need / locked / craft block toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.bag_full/);
    expect(src).toMatch(/toast\.craft_queue_full/);
    expect(src).toMatch(
      /toast\.bag_full[\s\S]*?toast\.need[\s\S]*?toast\.locked[\s\S]*?haptics\.pulse\('hit'\)/,
    );
  });
});
