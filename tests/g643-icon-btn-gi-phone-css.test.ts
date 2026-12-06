/**
 * G643: phone top-action icon glyphs compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G643 icon-btn .gi phone CSS', () => {
  it('ships a ≤420px rule for .icon-btn .gi', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.icon-btn \.gi\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.icon-btn \.gi\s*\{[^}]*width:\s*24px/,
    );
  });
});
