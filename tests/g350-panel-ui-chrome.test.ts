/**
 * G350: panel edge still plays ui-open / ui-tab / ui-close with haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G350 panel UI chrome + haptic', () => {
  it('keeps ui-open/tab/close play on panel edge with hit pulse', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/ui-open/);
    expect(src).toMatch(/ui-tab/);
    expect(src).toMatch(/ui-close/);
    expect(src).toMatch(
      /ui-tab':'ui-open'\):'ui-close'[\s\S]*?haptics\.pulse\('hit'\)/,
    );
  });
});
