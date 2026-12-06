/**
 * G349: panel open/tab/close edge haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G349 panel edge haptic', () => {
  it('pulses hit haptic when the panel changes', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/previousPanel/);
    expect(src).toMatch(
      /st\.panel!==this\.previousPanel[\s\S]*?haptics\.pulse\('hit'\)/,
    );
  });
});
