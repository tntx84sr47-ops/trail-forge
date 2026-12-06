/**
 * G470: phone telegram join controls.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G470 tg-join phone CSS', () => {
  it('ships a ≤420px rule for .tg-big / .tg-code', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tg-big\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tg-code\s*\{[^}]*font-size:\s*22px/,
    );
  });
});
