/**
 * G234: phone media query for market liveops banners.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G234 market liveops phone CSS', () => {
  it('ships a ≤420px rule for .mk-liveops', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-liveops\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-liveops\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
