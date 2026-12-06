/**
 * G399: market toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G399 market toast haptic', () => {
  it('pulses pack haptic on market buy/sell/deny toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.market_bought/);
    expect(src).toMatch(/toast\.market_stock/);
    expect(src).toMatch(
      /toast\.market_bought[\s\S]*?toast\.market_stock['"]\)\)haptics\.pulse\('pack'\)/,
    );
  });
});
